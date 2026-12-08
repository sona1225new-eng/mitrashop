import bcrypt from "bcryptjs";
import { randomInt } from "node:crypto";
import { z } from "zod";
import { connectToDatabase } from "../../../../../src/lib/db.js";
import { readJson, validationError } from "../../../../../src/lib/http.js";
import { sendEmail } from "../../../../../src/lib/email.js";
import { passwordResetEmail } from "../../../../../src/lib/emailTemplates.js";
import Customer from "../../../../../src/models/Customer.js";
import PasswordResetToken from "../../../../../src/models/PasswordResetToken.js";

const requestSchema = z.discriminatedUnion("step", [
  z.object({
    step: z.literal("request"),
    identifier: z.string().trim().min(3).max(254),
  }),
  z.object({
    step: z.literal("confirm"),
    identifier: z.string().trim().min(3).max(254),
    code: z.string().trim().min(4).max(16),
    newPassword: z.string().min(6).max(200),
  }),
]);

export async function POST(request) {
  const { data: body, error: bodyError } = await readJson(request);
  if (bodyError) return Response.json({ error: bodyError }, { status: 400 });
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);

  try {
    await connectToDatabase();
    const identifier = parsed.data.identifier.toLowerCase();
    const customer = await Customer.findOne(
      identifier.includes("@")
        ? { email: identifier }
        : { mobile: identifier.replace(/\D/g, "").slice(-10) },
    );

    if (parsed.data.step === "request") {
      if (!customer) {
        return Response.json({ ok: true, message: "If an account exists, a reset code has been emailed." });
      }
      const code = String(randomInt(100000, 999999));
      const codeHash = await bcrypt.hash(code, 10);
      await PasswordResetToken.deleteMany({ email: customer.email });
      await PasswordResetToken.create({
        email: customer.email,
        codeHash,
        expiresAt: new Date(Date.now() + 15 * 60 * 1000),
      });
      const tpl = passwordResetEmail(customer, code);
      await sendEmail({ to: customer.email, ...tpl, type: "password_reset", storeHtml: false });
      return Response.json({ ok: true, message: "If an account exists, a reset code has been emailed." });
    }

    if (!customer) {
      return Response.json({ error: "Invalid verification code or account." }, { status: 400 });
    }
    const tokenDoc = await PasswordResetToken.findOne({ email: customer.email });
    if (!tokenDoc || tokenDoc.expiresAt < new Date()) {
      return Response.json({ error: "Reset code has expired. Request a new code." }, { status: 400 });
    }
    const valid = await bcrypt.compare(parsed.data.code, tokenDoc.codeHash);
    if (!valid) {
      return Response.json({ error: "Invalid verification code." }, { status: 400 });
    }
    customer.passwordHash = await bcrypt.hash(parsed.data.newPassword, 12);
    await customer.save();
    await PasswordResetToken.deleteMany({ email: customer.email });
    return Response.json({ ok: true, message: "Password reset successful. You can sign in now." });
  } catch (error) {
    console.error("Password reset failed:", error);
    return Response.json({ error: error.message || "Could not process password reset." }, { status: 503 });
  }
}
