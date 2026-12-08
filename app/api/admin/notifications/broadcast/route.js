import { z } from "zod";
import { requireAdminApi } from "../../../../../src/lib/adminAuth.js";
import { connectToDatabase } from "../../../../../src/lib/db.js";
import { databaseError, readJson, validationError } from "../../../../../src/lib/http.js";
import { getNotificationSettings } from "../../../../../src/lib/notifications.js";
import Customer from "../../../../../src/models/Customer.js";
import Notification from "../../../../../src/models/Notification.js";

const broadcastSchema = z.object({
  title: z.string().trim().min(2, "Enter a title.").max(120),
  message: z.string().trim().min(4, "Enter a message.").max(600),
  link: z.string().trim().max(300).optional().default("/landing-page-two"),
});

export async function POST(request) {
  const authError = await requireAdminApi();
  if (authError) return authError;

  const { data: body, error: bodyError } = await readJson(request);
  if (bodyError) return Response.json({ error: bodyError }, { status: 400 });
  const parsed = broadcastSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);

  try {
    await connectToDatabase();
    const settings = await getNotificationSettings();
    if (settings.events.broadcast?.inApp === false) {
      return Response.json({ error: "Customer broadcasts are disabled in notification settings." }, { status: 409 });
    }

    const customers = await Customer.find({}).select("_id").lean();
    if (!customers.length) {
      return Response.json({ ok: true, count: 0 });
    }
    const docs = customers.map((customer) => ({
      userId: customer._id,
      role: "customer",
      type: "broadcast",
      title: parsed.data.title,
      message: parsed.data.message,
      link: parsed.data.link || "/landing-page-two",
      isRead: false,
    }));
    await Notification.insertMany(docs);
    return Response.json({ ok: true, count: docs.length }, { status: 201 });
  } catch (error) {
    return databaseError(error);
  }
}
