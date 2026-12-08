import { z } from "zod";
import { connectToDatabase } from "../../../../../src/lib/db.js";
import { getCustomerSession } from "../../../../../src/lib/adminAuth.js";
import { readJson, validationError } from "../../../../../src/lib/http.js";
import { notifyCustomerOrderRequest } from "../../../../../src/lib/notifications.js";
import Order from "../../../../../src/models/Order.js";

const reasons = {
  cancel: ["Ordered by mistake", "Found a better price", "Delivery too slow", "Other"],
  return: ["Damaged", "Wrong item", "Not as described", "Not working", "Other"],
  exchange: ["Changed my mind", "Need another variant", "Product unsuitable", "Other"],
};

const requestSchema = z.object({
  type: z.enum(["cancel", "return", "exchange"]),
  itemIndexes: z.array(z.number().int().min(0).max(49)).min(1).max(50)
    .refine((indexes) => new Set(indexes).size === indexes.length, "Select each item only once."),
  reason: z.string().trim().min(1).max(60),
  comment: z.string().trim().max(1000).optional().default(""),
  photos: z.array(z.string().url().max(2048).refine((value) => {
    try {
      return new URL(value).protocol === "https:" && new URL(value).hostname === "res.cloudinary.com";
    } catch {
      return false;
    }
  }, "Photos must be uploaded to the approved image host.")).max(3).optional().default([]),
  refundMethod: z.enum(["original", "store-credit"]).optional(),
  exchangeOption: z.enum(["same-product", "different-variant"]).optional(),
  requestedVariant: z.string().trim().max(120).optional().default(""),
}).superRefine((request, context) => {
  if (!reasons[request.type].includes(request.reason)) {
    context.addIssue({ code: "custom", path: ["reason"], message: "Choose a valid reason." });
  }
  if (request.type === "return" && !request.refundMethod) {
    context.addIssue({ code: "custom", path: ["refundMethod"], message: "Choose a refund method." });
  }
  if (request.type === "exchange" && !request.exchangeOption) {
    context.addIssue({ code: "custom", path: ["exchangeOption"], message: "Choose an exchange option." });
  }
  if (request.type === "exchange" && request.exchangeOption === "different-variant" && !request.requestedVariant) {
    context.addIssue({ code: "custom", path: ["requestedVariant"], message: "Tell us which variant you need." });
  }
});

export async function POST(request, context) {
  const customerSession = await getCustomerSession();
  if (!customerSession) return Response.json({ error: "Customer login required." }, { status: 401 });

  const { data: body, error: bodyError } = await readJson(request);
  if (bodyError) return Response.json({ error: bodyError }, { status: 400 });
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);

  try {
    await connectToDatabase();
    const { id } = await context.params;
    const order = await Order.findOne({ _id: id, user: customerSession.sub }).lean();
    if (!order) return Response.json({ error: "Order not found." }, { status: 404 });

    const input = parsed.data;
    if (input.itemIndexes.some((index) => !order.items[index])) {
      return Response.json({ error: "One or more selected items are not part of this order." }, { status: 400 });
    }
    if (input.itemIndexes.some((index) => (order.requestedItemIndexes || []).includes(index))) {
      return Response.json({ error: "A request has already been made for one or more selected items." }, { status: 409 });
    }

    if (input.type === "cancel" && !["Placed", "Packed"].includes(order.status)) {
      return Response.json({ error: "Only placed or packed orders can be cancelled." }, { status: 409 });
    }
    if (input.type !== "cancel") {
      if (order.status !== "Delivered") {
        return Response.json({ error: "Returns and exchanges are available only for delivered orders." }, { status: 409 });
      }
      const deliveredEvent = [...(order.statusHistory || [])].reverse().find((event) => event.status === "Delivered");
      const deliveredAt = new Date(deliveredEvent?.at || order.updatedAt || order.createdAt).getTime();
      if (!Number.isFinite(deliveredAt) || Date.now() < deliveredAt || Date.now() - deliveredAt > 7 * 24 * 60 * 60 * 1000) {
        return Response.json({ error: "The 7-day return window is closed." }, { status: 409 });
      }
    }

    const selectedItems = input.itemIndexes.map((index) => ({
      index,
      itemId: order.items[index].id,
      name: order.items[index].name,
      quantity: order.items[index].quantity,
    }));
    const alreadyRequestedIndexes = new Set(order.requestedItemIndexes || []);
    const isFullCancellation = input.type === "cancel" && order.items.every((_, index) =>
      alreadyRequestedIndexes.has(index) || input.itemIndexes.includes(index));
    const initialStatus = input.type === "cancel" ? "Cancelled" : "Requested";
    const createdAt = new Date();
    const orderRequest = {
      type: input.type,
      items: selectedItems,
      reason: input.reason,
      comment: input.comment,
      photos: input.photos,
      refundMethod: input.type === "return" ? input.refundMethod : undefined,
      exchangeOption: input.type === "exchange" ? input.exchangeOption : undefined,
      requestedVariant: input.type === "exchange" ? input.requestedVariant : "",
      status: initialStatus,
      history: [{ status: initialStatus, at: createdAt, note: input.reason }],
      createdAt,
    };
    const update = {
      $push: { orderRequests: orderRequest },
      $addToSet: { requestedItemIndexes: { $each: input.itemIndexes } },
    };
    if (isFullCancellation) {
      update.$set = { status: "Cancelled" };
      update.$push.statusHistory = { status: "Cancelled", at: createdAt, note: input.reason };
    }

    const updatedOrder = await Order.findOneAndUpdate(
      {
        _id: order._id,
        user: customerSession.sub,
        status: order.status,
        requestedItemIndexes: { $nin: input.itemIndexes },
      },
      update,
      { new: true, runValidators: true },
    ).lean();
    if (!updatedOrder) {
      return Response.json({ error: "The order changed or a request already exists for a selected item." }, { status: 409 });
    }
    await notifyCustomerOrderRequest(updatedOrder, orderRequest);
    return Response.json({ item: updatedOrder }, { status: 201 });
  } catch (error) {
    console.error("Customer order request could not be saved:", error);
    return Response.json({ error: error.message || "Could not save your request." }, { status: 503 });
  }
}
