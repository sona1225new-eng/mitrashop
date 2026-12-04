import mongoose from "mongoose";
import { z } from "zod";
import { connectToDatabase } from "../../../../src/lib/db.js";
import { getCustomerSession } from "../../../../src/lib/adminAuth.js";
import { readJson, validationError } from "../../../../src/lib/http.js";
import Order from "../../../../src/models/Order.js";

const cancellationReasons = [
  "Ordered by mistake",
  "Found a better price",
  "Delivery too slow",
  "Other",
];

const cancellationSchema = z.object({
  reason: z.enum(cancellationReasons),
});

export async function PATCH(request, context) {
  const customerSession = await getCustomerSession();
  if (!customerSession) return Response.json({ error: "Customer login required." }, { status: 401 });

  const { data: body, error: bodyError } = await readJson(request);
  if (bodyError) return Response.json({ error: bodyError }, { status: 400 });
  const parsed = cancellationSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);

  try {
    await connectToDatabase();
    const { id } = await context.params;
    if (!mongoose.isValidObjectId(id)) {
      return Response.json({ error: "Order not found." }, { status: 404 });
    }

    const cancelledAt = new Date();
    const item = await Order.findOneAndUpdate(
      { _id: id, user: customerSession.sub, status: { $in: ["Placed", "Packed"] } },
      {
        $set: {
          status: "Cancelled",
          cancelReason: parsed.data.reason,
          cancelledAt,
        },
        $push: {
          statusHistory: { status: "Cancelled", at: cancelledAt, note: parsed.data.reason },
        },
      },
      { new: true, runValidators: true },
    ).lean();

    if (!item) {
      const ownedOrder = await Order.exists({ _id: id, user: customerSession.sub });
      return ownedOrder
        ? Response.json({ error: "Only placed or packed orders can be cancelled." }, { status: 409 })
        : Response.json({ error: "Order not found." }, { status: 404 });
    }

    return Response.json({ item: { ...item, shippingAddress: item.deliveryAddress } });
  } catch (error) {
    console.error("Customer order cancellation failed:", error);
    return Response.json({ error: error.message || "Could not cancel your order." }, { status: 503 });
  }
}
