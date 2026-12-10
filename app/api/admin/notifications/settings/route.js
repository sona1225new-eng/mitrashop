import { z } from "zod";
import { requireAdminApi } from "../../../../../src/lib/adminAuth.js";
import { connectToDatabase } from "../../../../../src/lib/db.js";
import { databaseError, readJson, validationError } from "../../../../../src/lib/http.js";
import { getNotificationSettings, NOTIFICATION_EVENT_LABELS } from "../../../../../src/lib/notifications.js";
import { buildNotificationEventUpdate } from "../../../../../src/lib/notificationSettings.js";
import NotificationSettings, { DEFAULT_NOTIFICATION_EVENTS } from "../../../../../src/models/NotificationSettings.js";

const eventKeySchema = z.string().refine(
  (key) => Object.prototype.hasOwnProperty.call(DEFAULT_NOTIFICATION_EVENTS, key),
  "Unknown notification event.",
);

const settingsSchema = z.object({
  events: z.record(
    eventKeySchema,
    z.object({
      inApp: z.boolean(),
      email: z.boolean(),
    }),
  ),
});

const eventSettingSchema = z.object({
  eventKey: eventKeySchema,
  channel: z.enum(["inApp", "email"]),
  enabled: z.boolean(),
});

function eventSettingUpdates(events) {
  return Object.entries(events).reduce((updates, [eventKey, channels]) => {
    updates[`events.${eventKey}.inApp`] = channels.inApp;
    updates[`events.${eventKey}.email`] = channels.email;
    return updates;
  }, {});
}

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
      { $set: eventSettingUpdates(parsed.data.events) },
      { upsert: true, new: true },
    );
    const settings = await getNotificationSettings();
    return Response.json({ settings });
  } catch (error) {
    return databaseError(error);
  }
}

export async function PATCH(request) {
  const authError = await requireAdminApi();
  if (authError) return authError;

  const { data: body, error: bodyError } = await readJson(request);
  if (bodyError) return Response.json({ error: bodyError }, { status: 400 });
  const parsed = eventSettingSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);

  try {
    await connectToDatabase();
    await NotificationSettings.findOneAndUpdate(
      { key: "default" },
      buildNotificationEventUpdate(parsed.data.eventKey, parsed.data.channel, parsed.data.enabled),
      { upsert: true, new: true },
    );
    const settings = await getNotificationSettings();
    return Response.json({ settings });
  } catch (error) {
    return databaseError(error);
  }
}
