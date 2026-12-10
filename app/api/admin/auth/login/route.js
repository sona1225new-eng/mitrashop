import bcrypt from "bcryptjs";
import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import Admin from "../../../../../src/models/Admin.js";
import AdminLoginAttempt from "../../../../../src/models/AdminLoginAttempt.js";
import { adminCookieOptions, createAdminToken } from "../../../../../src/lib/adminAuth.js";
import { connectToDatabase } from "../../../../../src/lib/db.js";
import { adminLoginSchema } from "../../../../../src/lib/adminSchemas.js";
import { readJson, validationError } from "../../../../../src/lib/http.js";
import { verifyRecaptcha } from "../../../../../src/lib/recaptcha.js";

const LOCK_MS = 15 * 60 * 1000;

export async function POST(request) {
  const { data: body, error: bodyError } = await readJson(request);
  if (bodyError) return Response.json({ error: bodyError }, { status: 400 });
  const parsed = adminLoginSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);

  const captcha = await verifyRecaptcha(parsed.data.recaptchaToken, "admin_login");
  if (!captcha.ok) {
    return Response.json(
      { error: captcha.temporary ? captcha.error : "Spam check failed" },
      { status: captcha.temporary ? 503 : 400 },
    );
  }

  try {
    await connectToDatabase();
    const email = parsed.data.email.toLowerCase();
    const address = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    const key = createHash("sha256").update(`${email}:${address}`).digest("hex");
    const now = new Date();
    const attempt = await AdminLoginAttempt.findOne({ key });
    if (attempt?.lockUntil && attempt.lockUntil > now) {
      const seconds = Math.ceil((attempt.lockUntil.getTime() - now.getTime()) / 1000);
      return Response.json({ error: `Too many failed attempts. Try again in ${seconds} seconds.` }, { status: 429 });
    }

    const admin = await Admin.findOne({ email });
    const valid = admin && await bcrypt.compare(parsed.data.password, admin.passwordHash);
    if (!valid) {
      const attempts = (attempt?.attempts || 0) + 1;
      const lockUntil = attempts >= 5 ? new Date(now.getTime() + LOCK_MS) : null;
      await AdminLoginAttempt.findOneAndUpdate(
        { key },
        { $set: { attempts, lockUntil, expiresAt: lockUntil || new Date(now.getTime() + LOCK_MS) } },
        { upsert: true, new: true, setDefaultsOnInsert: true },
      );
      return Response.json({ error: attempts >= 5 ? "Too many failed attempts. Login is blocked for 15 minutes." : "Invalid email or password." }, { status: 401 });
    }

    await AdminLoginAttempt.deleteOne({ key });
    const token = await createAdminToken(admin);
    const response = NextResponse.json({ ok: true, admin: { email: admin.email } });
    response.cookies.set("mitra_admin_session", token, adminCookieOptions());
    return response;
  } catch (error) {
    console.error("Admin login failed:", error);
    return Response.json({ error: error.message || "Could not sign in." }, { status: 503 });
  }
}

export async function GET() {
  return Response.json({ error: "Method not allowed." }, { status: 405 });
}
