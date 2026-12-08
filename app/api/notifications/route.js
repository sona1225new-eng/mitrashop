import { z } from "zod";
import mongoose from "mongoose";
import { connectToDatabase } from "../../../src/lib/db.js";
import { getCustomerSession } from "../../../src/lib/adminAuth.js";
import { readJson, validationError } from "../../../src/lib/http.js";
import Notification from "../../../src/models/Notification.js";

const patchSchema = z.object({
  id: z.string().trim().optional(),
  markAll: z.boolean().optional(),
}).refine((data) => Boolean(data.id || data.markAll), {
  message: "Provide notification id or markAll.",
});

export async function GET() {
  const session = await getCustomerSession();
  if (!session) return Response.json({ error: "Customer login required." }, { status: 401 });

  try {
    await connectToDatabase();
    const filter = { userId: session.sub, role: "customer" };
    const [items, unreadCount] = await Promise.all([
      Notification.find(filter).sort({ createdAt: -1 }).limit(50).lean(),
      Notification.countDocuments({ ...filter, isRead: false }),
    ]);
    return Response.json({ items, unreadCount });
  } catch (error) {
    console.error("Customer notifications load failed:", error);
    return Response.json({ error: error.message || "Could not load notifications." }, { status: 503 });
  }
}

export async function PATCH(request) {
  const session = await getCustomerSession();
  if (!session) return Response.json({ error: "Customer login required." }, { status: 401 });

  const { data: body, error: bodyError } = await readJson(request);
  if (bodyError) return Response.json({ error: bodyError }, { status: 400 });
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);

  try {
    await connectToDatabase();
    if (parsed.data.markAll) {
      await Notification.updateMany(
        { userId: session.sub, role: "customer", isRead: false },
        { $set: { isRead: true } },
      );
    } else if (parsed.data.id) {
      if (!mongoose.isValidObjectId(parsed.data.id)) {
        return Response.json({ error: "Invalid notification id." }, { status: 400 });
      }
      await Notification.updateOne(
        { _id: parsed.data.id, userId: session.sub, role: "customer" },
        { $set: { isRead: true } },
      );
    }
    const unreadCount = await Notification.countDocuments({ userId: session.sub, role: "customer", isRead: false });
    return Response.json({ ok: true, unreadCount });
  } catch (error) {
    console.error("Customer notifications update failed:", error);
    return Response.json({ error: error.message || "Could not update notifications." }, { status: 503 });
  }
}
