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
          if (product.stock < item.quantity) throw new Error(`${product.name} does not have enough stock.`);
          return {
            product: product._id,
            id: product.slug,
            name: product.name,
            category: product.category?.name || "",
            image: product.images?.[0] || "",
            price: product.price,
            quantity: item.quantity,
            total: product.price * item.quantity,
          };
        });
        const requestedBySlug = new Map();
        for (const item of items) {
          requestedBySlug.set(item.id, (requestedBySlug.get(item.id) || 0) + item.quantity);
        }
        for (const [slug, quantity] of requestedBySlug) {
          const product = productBySlug.get(slug);
          const stockUpdate = await Product.updateOne(
            { _id: product._id, stock: { $gte: quantity } },
            { $inc: { stock: -quantity } },
            { session },
          );
          if (!stockUpdate.modifiedCount) throw new Error(`${product.name} does not have enough stock.`);

          const alert = getLowStockAlertTransition(product, quantity);
          if (alert) lowStockTransitions.push(alert);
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
    await notifyOrderPlaced(order);
    try {
      await Promise.all(lowStockTransitions.map((product) => notifyAdminLowStock(product)));
    } catch (stockNotifError) {
      console.error("Low stock notification check failed:", stockNotifError);
    }
    return Response.json({ order }, { status: 201 });
  } catch (error) {
    if (error.message.startsWith("Product ") || error.message.includes("does not have enough stock")) {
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
