import mongoose from "mongoose";
import { requireAdminApi } from "../../../../../src/lib/adminAuth.js";
import { connectToDatabase } from "../../../../../src/lib/db.js";
import { orderStatusSchema } from "../../../../../src/lib/adminSchemas.js";
import { databaseError, readJson, validationError } from "../../../../../src/lib/http.js";
import { notifyOrderStatusChange } from "../../../../../src/lib/notifications.js";
import Order from "../../../../../src/models/Order.js";

export async function GET(request, context) {
  const authError = await requireAdminApi();
  if (authError) return authError;
  try {
    await connectToDatabase();
    const { id } = await context.params;
    const item = await Order.findById(id).lean();
    return item ? Response.json({ item }) : Response.json({ error: "Order not found." }, { status: 404 });
  } catch (error) {
    return databaseError(error);
  }
}

export async function PATCH(request, context) {
  const authError = await requireAdminApi();
  if (authError) return authError;
  const { data: body, error: bodyError } = await readJson(request);
  if (bodyError) return Response.json({ error: bodyError }, { status: 400 });
  const parsed = orderStatusSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);
  try {
    await connectToDatabase();
    const { id } = await context.params;
    const order = await Order.findById(id);
    if (!order) return Response.json({ error: "Order not found." }, { status: 404 });
    const statuses = ["Placed", "Packed", "Shipped", "Out for delivery", "Delivered", "Cancelled"];
    const currentIndex = statuses.indexOf(order.status);
    const nextIndex = statuses.indexOf(parsed.data.status);
    const cancelled = parsed.data.status === "Cancelled";
    const delivered = parsed.data.status === "Delivered";
    if (order.status === "Cancelled" || order.status === "Delivered") {
      return Response.json({ error: `Orders marked ${order.status} cannot change status.` }, { status: 409 });
    }
    if (!cancelled && nextIndex !== currentIndex + 1) {
      return Response.json({ error: "Status transitions must follow the fulfillment sequence." }, { status: 409 });
    }
    if (cancelled && delivered) {
      return Response.json({ error: "Invalid status transition." }, { status: 409 });
    }
    if (order.status !== parsed.data.status) {
      const changedAt = new Date();
      order.status = parsed.data.status;
      order.statusHistory.push({ status: parsed.data.status, at: changedAt, note: parsed.data.note });
      if (cancelled) {
        order.cancelReason = parsed.data.note;
        order.cancelledAt = changedAt;
      }
      await order.save();
      await notifyOrderStatusChange(order, parsed.data.status, parsed.data.note);
    }
    return Response.json({ item: order });
  } catch (error) {
    return databaseError(error);
  }
}

export async function DELETE(request, context) {
  const authError = await requireAdminApi();
  if (authError) return authError;
  try {
    await connectToDatabase();
    const { id } = await context.params;
    if (!mongoose.isValidObjectId(id)) {
      return Response.json({ error: "Order not found." }, { status: 404 });
    }
    const item = await Order.findByIdAndDelete(id).select("_id").lean();
    if (!item) return Response.json({ error: "Order not found." }, { status: 404 });
    return Response.json({ ok: true, id: String(item._id) });
  } catch (error) {
    return databaseError(error);
  }
}
