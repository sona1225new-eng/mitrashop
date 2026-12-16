import { z } from "zod";
import mongoose from "mongoose";
import { connectToDatabase } from "../../../src/lib/db.js";
import { getCustomerSession } from "../../../src/lib/adminAuth.js";
import { readJson, validationError } from "../../../src/lib/http.js";
import { verifyRecaptcha } from "../../../src/lib/recaptcha.js";
import { notifyAdminLowStock, notifyOrderPlaced } from "../../../src/lib/notifications.js";
import { getLowStockAlertTransition } from "../../../src/lib/stockAlerts.js";
import Customer from "../../../src/models/Customer.js";
import Order from "../../../src/models/Order.js";
import Product from "../../../src/models/Product.js";
import { getDefaultProjectKitOption, getProjectKitOptions } from "../../../src/lib/projectKitOptions.js";
import { revalidateStorefront } from "../../../src/lib/revalidateStorefront.js";

const checkoutSchema = z.object({
  customer: z.object({
    fullName: z.string().trim().min(2).max(120),
    email: z.string().trim().email().max(254),
    mobile: z.string().trim().regex(/^\d{10}$/),
  }),
  deliveryAddress: z.object({
    fullName: z.string().trim().min(2).max(120),
    email: z.string().trim().email().optional().default(""),
    mobile: z.string().trim().regex(/^\d{10}$/),
    address: z.string().trim().min(5).max(300),
    landmark: z.string().trim().max(200).optional().default(""),
    city: z.string().trim().min(2).max(100),
    state: z.string().trim().min(2).max(100),
    pincode: z.string().trim().regex(/^\d{6}$/),
    lat: z.union([z.coerce.number().min(-90).max(90), z.null()]).optional().default(null),
    lng: z.union([z.coerce.number().min(-180).max(180), z.null()]).optional().default(null),
  }),
  items: z.array(z.object({
    id: z.string().trim().min(1).max(180),
    kitOptionId: z.string().trim().max(64).optional().default(""),
    quantity: z.coerce.number().int().min(1).max(100),
  })).min(1).max(50),
  payment: z.object({
    method: z.enum(["cod", "upi", "card"]),
    label: z.string().trim().max(100),
  }),
  couponCode: z.string().trim().max(40).optional().default(""),
  recaptchaToken: z.string().nullable().optional(),
});

export async function POST(request) {
  const { data: body, error: bodyError } = await readJson(request);
  if (bodyError) return Response.json({ error: bodyError }, { status: 400 });
  const parsed = checkoutSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);

  const captcha = await verifyRecaptcha(parsed.data.recaptchaToken, "checkout");
  if (!captcha.ok) {
    return Response.json(
      { error: captcha.temporary ? captcha.error : "Spam check failed" },
      { status: captcha.temporary ? 503 : 400 },
    );
  }

  try {
    await connectToDatabase();
    const input = parsed.data;
    const customerSession = await getCustomerSession();
    if (!customerSession) return Response.json({ error: "Customer login required." }, { status: 401 });
    const user = await Customer.findById(customerSession.sub);
    if (!user) return Response.json({ error: "Customer account was not found." }, { status: 401 });

    const slugs = [...new Set(input.items.map((item) => item.id))];
    const session = await mongoose.startSession();
    let order;
    let lowStockTransitions = [];
    try {
      await session.withTransaction(async () => {
        lowStockTransitions = [];
        const products = await Product.find({ slug: { $in: slugs }, status: "published" })
          .populate("category", "name")
          .session(session)
          .lean();
        const productBySlug = new Map(products.map((product) => [product.slug, product]));
        const items = input.items.map((item) => {
          const product = productBySlug.get(item.id);
          if (!product) throw new Error(`Product "${item.id}" is not available for purchase.`);
          let selectedOption = null;
          let kitOptionId = "";
          let price = product.price;
          let itemStock = product.stock;
          if (product.type === "project") {
            const options = getProjectKitOptions(product);
            selectedOption = item.kitOptionId
              ? options.find((option) => String(option._id || option.id || "standard") === item.kitOptionId)
              : getDefaultProjectKitOption(product);
            if (!selectedOption) throw new Error(`Kit option for ${product.name} is no longer available.`);
            kitOptionId = String(selectedOption._id || selectedOption.id || "standard");
            if (selectedOption.enabled === false) throw new Error(`Kit option "${selectedOption.name}" for ${product.name} is disabled.`);
            price = Number(selectedOption.price);
            itemStock = selectedOption.stock ?? (product.kitOptions?.length ? null : product.stock);
            if (itemStock !== null && itemStock < item.quantity) {
              throw new Error(`Kit option "${selectedOption.name}" for ${product.name} does not have enough stock.`);
            }
          } else if (product.stock < item.quantity) {
            throw new Error(`${product.name} does not have enough stock.`);
          }
          return {
            product: product._id,
            id: product.slug,
            name: product.name,
            kitOptionId,
            kitOptionName: selectedOption?.name || "",
            kitOptionPrice: selectedOption ? price : null,
            includes: selectedOption?.includes || [],
            category: product.category?.name || "",
            image: product.images?.[0] || "",
            price,
            quantity: item.quantity,
            total: price * item.quantity,
          };
        });
        const requestedByOption = new Map();
        for (const item of items) {
          const key = `${item.id}::${item.kitOptionId}`;
          requestedByOption.set(key, (requestedByOption.get(key) || 0) + item.quantity);
        }
        for (const [key, quantity] of requestedByOption) {
          const [slug, kitOptionId] = key.split("::");
          const product = productBySlug.get(slug);
          const orderLine = items.find((item) => item.id === slug && item.kitOptionId === kitOptionId);
          if (product.type === "project" && product.kitOptions?.length) {
            const option = product.kitOptions.find((entry) => String(entry._id) === kitOptionId);
            if (!option) throw new Error(`Kit option for ${product.name} is no longer available.`);
            if (option.stock === null || option.stock === undefined) continue;
            const stockUpdate = await Product.updateOne(
              { _id: product._id, kitOptions: { $elemMatch: { _id: option._id, enabled: true, stock: { $gte: quantity } } } },
              { $inc: { "kitOptions.$.stock": -quantity } },
              { session },
            );
            if (!stockUpdate.modifiedCount) throw new Error(`Kit option "${option.name}" for ${product.name} does not have enough stock or is disabled.`);
            const alert = getLowStockAlertTransition({
              ...product,
              stock: option.stock,
              type: "project",
              kitOptionName: option.name,
            }, quantity);
            if (alert) lowStockTransitions.push(alert);
          } else {
            const stockUpdate = await Product.updateOne(
              { _id: product._id, stock: { $gte: quantity } },
              { $inc: { stock: -quantity } },
              { session },
            );
            if (!stockUpdate.modifiedCount) {
              const label = orderLine?.kitOptionName ? `Kit option "${orderLine.kitOptionName}" for ${product.name}` : product.name;
              throw new Error(`${label} does not have enough stock.`);
            }
            const alert = getLowStockAlertTransition({
              ...product,
              stock: product.stock,
              type: product.type,
              ...(product.type === "project" ? { kitOptionName: orderLine?.kitOptionName || "Standard" } : {}),
            }, quantity);
            if (alert) lowStockTransitions.push(alert);
          }
        }
        const subtotal = items.reduce((sum, item) => sum + item.total, 0);
        const couponCode = input.couponCode.toUpperCase();
        const discount = couponCode === "MITRA10" ? Math.round(subtotal * 0.1)
          : couponCode === "MAKER100" ? Math.min(subtotal, 100)
            : 0;
        const shipping = subtotal - discount >= 1999 || subtotal === 0 ? 0 : 99;
        const total = subtotal - discount + shipping;
        const orderId = `MITRA-${Date.now().toString(36).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;
        const status = "Placed";
        const orderData = {
          orderId,
          user: user._id,
          customer: {
            fullName: user.fullName,
            email: user.email,
            mobile: user.mobile,
          },
          items,
          total,
          pricing: { subtotal, discount, couponCode: discount ? couponCode : null, shipping, grandTotal: total },
          payment: {
            method: input.payment.method,
            label: input.payment.label,
            status: input.payment.method === "cod" ? "Pay on Delivery" : "Paid (Simulated)",
          },
          status,
          statusHistory: [{ status, note: "Order placed" }],
          deliveryAddress: input.deliveryAddress,
        };
        [order] = await Order.create([orderData], { session });
      });
    } finally {
      await session.endSession();
    }
    revalidateStorefront();
    await notifyOrderPlaced(order);
    try {
      await Promise.all(lowStockTransitions.map((product) => notifyAdminLowStock(product)));
    } catch (stockNotifError) {
      console.error("Low stock notification check failed:", stockNotifError);
    }
    return Response.json({ order }, { status: 201 });
  } catch (error) {
    if (error.message.startsWith("Product ") || error.message.includes("does not have enough stock") || error.message.startsWith("Kit option")) {
      return Response.json({ error: error.message }, { status: 409 });
    }
    console.error("Order creation failed:", error);
    return Response.json({ error: error.message || "Could not save your order." }, { status: 503 });
  }
}

export async function GET() {
  const session = await getCustomerSession();
  if (!session) return Response.json({ error: "Customer login required." }, { status: 401 });
  try {
    await connectToDatabase();
    const orders = await Order.find({ user: session.sub }).sort({ createdAt: -1 }).lean();
    return Response.json({ items: orders.map((order) => ({
      ...order,
      shippingAddress: order.deliveryAddress,
      pricing: { ...order.pricing, grandTotal: order.total },
    })) });
  } catch (error) {
    console.error("Customer orders could not be loaded:", error);
    return Response.json({ error: error.message || "Could not load customer orders." }, { status: 503 });
  }
}
