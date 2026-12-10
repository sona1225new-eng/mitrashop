import { z } from "zod";
import { connectToDatabase } from "../../../src/lib/db.js";
import { readJson, validationError } from "../../../src/lib/http.js";
import { verifyRecaptcha } from "../../../src/lib/recaptcha.js";
import { createNotification } from "../../../src/lib/notifications.js";
import ContactMessage from "../../../src/models/ContactMessage.js";

const contactSchema = z.object({
  name: z.string().trim().min(2, "Enter your name.").max(120),
  email: z.string().trim().email("Enter a valid email address.").max(254),
  mobile: z.string().trim().max(20).optional().default(""),
  subject: z.string().trim().min(2, "Enter a subject.").max(180),
  message: z.string().trim().min(5, "Message must be at least 5 characters.").max(3000),
  recaptchaToken: z.string().nullable().optional(),
});

export async function POST(request) {
  const { data: body, error: bodyError } = await readJson(request);
  if (bodyError) return Response.json({ error: bodyError }, { status: 400 });

  const parsed = contactSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);

  const captcha = await verifyRecaptcha(parsed.data.recaptchaToken, "contact");
  if (!captcha.ok) {
    return Response.json(
      { error: captcha.temporary ? captcha.error : "Spam check failed" },
      { status: captcha.temporary ? 503 : 400 },
    );
  }

  try {
    await connectToDatabase();
    const { name, email, mobile, subject, message } = parsed.data;
    const item = await ContactMessage.create({ name, email, mobile, subject, message });
    await createNotification({
      role: "admin",
      type: "contact_message",
      title: `Contact message: ${subject}`,
      message: `${name} (${email}): ${message.slice(0, 120)}`,
      link: "/admin/notifications",
    });
    return Response.json({ ok: true, id: String(item._id) }, { status: 201 });
  } catch (error) {
    console.error("Contact submission failed:", error);
    return Response.json({ error: error.message || "Could not send your message." }, { status: 503 });
  }
}
