import { z } from "zod";
import { requireAdminApi } from "../../../../../../../src/lib/adminAuth.js";
import { connectToDatabase } from "../../../../../../../src/lib/db.js";
import { databaseError, readJson, validationError } from "../../../../../../../src/lib/http.js";
import { notifyAdminOrderRequestUpdate } from "../../../../../../../src/lib/notifications.js";
import Order from "../../../../../../../src/models/Order.js";

const requestStatusSchema = z.object({
  status: z.enum(["Approved", "Rejected", "Picked up", "Refunded", "New item shipped"]),
  note: z.string().trim().max(300).optional().default(""),
});

const nextRequestStatuses = {
  cancel: {},
  return: {
    Requested: ["Approved", "Rejected"],
    Approved: ["Picked up"],
    "Picked up": ["Refunded"],
  },
  exchange: {
    Requested: ["Approved", "Rejected"],
    Approved: ["Picked up"],
    "Picked up": ["New item shipped"],
  },
};

export async function PATCH(request, context) {
  const authError = await requireAdminApi();
  if (authError) return authError;

  const { data: body, error: bodyError } = await readJson(request);
  if (bodyError) return Response.json({ error: bodyError }, { status: 400 });
  const parsed = requestStatusSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);

  try {
    await connectToDatabase();
    const { id, requestId } = await context.params;
    const order = await Order.findById(id);
    if (!order) return Response.json({ error: "Order not found." }, { status: 404 });
    const orderRequest = order.orderRequests.id(requestId);
    if (!orderRequest) return Response.json({ error: "Order request not found." }, { status: 404 });

    const allowedStatuses = nextRequestStatuses[orderRequest.type]?.[orderRequest.status] || [];
    if (!allowedStatuses.includes(parsed.data.status)) {
      return Response.json({ error: `Cannot change ${orderRequest.status} to ${parsed.data.status}.` }, { status: 409 });
    }

    orderRequest.status = parsed.data.status;
    orderRequest.history.push({
      status: parsed.data.status,
      note: parsed.data.note,
    });
    await order.save();
    await notifyAdminOrderRequestUpdate(order, orderRequest);
    return Response.json({ item: order });
  } catch (error) {
    return databaseError(error);
  }
}
