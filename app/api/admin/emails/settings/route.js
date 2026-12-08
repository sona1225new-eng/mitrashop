import { z } from "zod";
import { requireAdminApi } from "../../../../../src/lib/adminAuth.js";
import { connectToDatabase } from "../../../../../src/lib/db.js";
import { getEmailSettings } from "../../../../../src/lib/email.js";
import { databaseError, readJson, validationError } from "../../../../../src/lib/http.js";
import NotificationSettings from "../../../../../src/models/NotificationSettings.js";

const settingsSchema = z.object({
  adminNotifyEmail: z.union([z.string().trim().email("Enter a valid admin email."), z.literal("")]).default(""),
  emailToggles: z.record(z.string(), z.boolean()).default({}),
});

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
      {
        $set: {
          adminNotifyEmail: parsed.data.adminNotifyEmail,
          emailEnabledByType: parsed.data.emailToggles,
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
    const settings = await getEmailSettings();
    return Response.json({ settings });
  } catch (error) {
    return databaseError(error);
  }
}
