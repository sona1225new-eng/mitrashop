import bcrypt from "bcryptjs";
import { getAdminSession } from "./adminAuth.js";
import { connectToDatabase } from "./db.js";
import Admin from "../models/Admin.js";
import AuditLog from "../models/AuditLog.js";

export async function verifyAdminPassword(password) {
  const session = await getAdminSession();
  if (!session?.email) return { ok: false, error: "Admin session expired. Please sign in again." };
  if (typeof password !== "string" || !password) {
    return { ok: false, error: "Admin password is required." };
  }
  await connectToDatabase();
  const admin = await Admin.findOne({ email: session.email }).select("email passwordHash").lean();
  if (!admin?.passwordHash) {
    return { ok: false, error: "Admin account not found." };
  }
  const matches = await bcrypt.compare(password, admin.passwordHash);
  if (!matches) {
    return { ok: false, error: "Incorrect admin password." };
  }
  return { ok: true, email: admin.email };
}

export async function logAdminAudit({ action, actorEmail, details = {} }) {
  try {
    await connectToDatabase();
    await AuditLog.create({
      action,
      actorEmail: String(actorEmail || "admin").toLowerCase(),
      details,
    });
  } catch (err) {
    console.error("Audit log failed:", err?.message || err);
  }
}
