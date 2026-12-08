import { z } from "zod";
import { requireAdminApi } from "../../../../../src/lib/adminAuth.js";
import { connectToDatabase } from "../../../../../src/lib/db.js";
import { databaseError, readJson, validationError } from "../../../../../src/lib/http.js";
import { getNotificationSettings, NOTIFICATION_EVENT_LABELS } from "../../../../../src/lib/notifications.js";
import NotificationSettings from "../../../../../src/models/NotificationSettings.js";

const settingsSchema = z.object({
  events: z.record(
    z.string(),
    z.object({
      inApp: z.boolean(),
      email: z.boolean(),
    }),
  ),
});

export async function GET() {
  const authError = await requireAdminApi();
  if (authError) return authError;

  try {
    await connectToDatabase();
    const settings = await getNotificationSettings();
    return Response.json({ settings, eventDefinitions: NOTIFICATION_EVENT_LABELS });
  } catch (error) {
    return databaseError(error);
  }
}

export async function PUT(request) {
  const authError = await requireAdminApi();
  if (authError) return authError;

  const { data: body, error: bodyError } = await readJson(request);
  if (bodyError) return Response.json({ error: bodyError }, { status: 400 });
  const parsed = settingsSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);

  try {
    await connectToDatabase();
    await NotificationSettings.findOneAndUpdate(
      { key: "default" },
      { $set: { events: parsed.data.events } },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
    const settings = await getNotificationSettings();
    return Response.json({ settings });
  } catch (error) {
    return databaseError(error);
  }
}
