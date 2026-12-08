import { z } from "zod";
import mongoose from "mongoose";
import { requireAdminApi } from "../../../../src/lib/adminAuth.js";
import { connectToDatabase } from "../../../../src/lib/db.js";
import { databaseError, readJson, validationError } from "../../../../src/lib/http.js";
import Notification from "../../../../src/models/Notification.js";

const patchSchema = z.object({
  id: z.string().trim().optional(),
  markAll: z.boolean().optional(),
}).refine((data) => Boolean(data.id || data.markAll), {
  message: "Provide notification id or markAll.",
});

export async function GET() {
  const authError = await requireAdminApi();
  if (authError) return authError;

  try {
    await connectToDatabase();
    const filter = { role: "admin" };
    const [items, unreadCount, latestOrderNotif] = await Promise.all([
      Notification.find(filter).sort({ createdAt: -1 }).limit(50).lean(),
      Notification.countDocuments({ ...filter, isRead: false }),
      Notification.findOne({ role: "admin", type: "order_placed" }).sort({ createdAt: -1 }).select("_id createdAt").lean(),
    ]);
    return Response.json({
      items,
      unreadCount,
      latestOrderId: latestOrderNotif ? String(latestOrderNotif._id) : null,
    });
  } catch (error) {
    return databaseError(error);
  }
}

export async function PATCH(request) {
  const authError = await requireAdminApi();
  if (authError) return authError;

  const { data: body, error: bodyError } = await readJson(request);
  if (bodyError) return Response.json({ error: bodyError }, { status: 400 });
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);

  try {
    await connectToDatabase();
    if (parsed.data.markAll) {
      await Notification.updateMany({ role: "admin", isRead: false }, { $set: { isRead: true } });
    } else if (parsed.data.id) {
      if (!mongoose.isValidObjectId(parsed.data.id)) {
        return Response.json({ error: "Invalid notification id." }, { status: 400 });
      }
      await Notification.updateOne({ _id: parsed.data.id, role: "admin" }, { $set: { isRead: true } });
    }
    const unreadCount = await Notification.countDocuments({ role: "admin", isRead: false });
    return Response.json({ ok: true, unreadCount });
  } catch (error) {
    return databaseError(error);
  }
}
