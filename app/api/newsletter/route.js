import { z } from "zod";
import { connectToDatabase } from "../../../src/lib/db.js";
import { readJson, validationError } from "../../../src/lib/http.js";
import { verifyRecaptcha } from "../../../src/lib/recaptcha.js";
import NewsletterSubscriber from "../../../src/models/NewsletterSubscriber.js";

const newsletterSchema = z.object({
  email: z.string().trim().email("Enter a valid email address.").max(254),
  recaptchaToken: z.string().nullable().optional(),
});

export async function POST(request) {
  const { data: body, error: bodyError } = await readJson(request);
  if (bodyError) return Response.json({ error: bodyError }, { status: 400 });

  const parsed = newsletterSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);

  const captcha = await verifyRecaptcha(parsed.data.recaptchaToken, "newsletter");
  if (!captcha.ok) {
    return Response.json(
      { error: captcha.temporary ? captcha.error : "Spam check failed" },
      { status: captcha.temporary ? 503 : 400 },
    );
  }

  try {
    await connectToDatabase();
    const email = parsed.data.email.toLowerCase();
    const existing = await NewsletterSubscriber.findOne({ email }).lean();
    if (existing) {
      return Response.json({ ok: true, alreadySubscribed: true, message: "You are already subscribed." });
    }
    await NewsletterSubscriber.create({ email });
    return Response.json({ ok: true, message: "Subscribed! Thanks for joining Mitra Shop." }, { status: 201 });
  } catch (error) {
    console.error("Newsletter subscription failed:", error);
    return Response.json({ error: error.message || "Could not subscribe right now." }, { status: 503 });
  }
}
