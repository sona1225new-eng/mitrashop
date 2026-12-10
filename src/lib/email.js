import { Resend } from "resend";
import EmailLog from "../models/EmailLog.js";
import NotificationSettings, { DEFAULT_NOTIFICATION_EVENTS } from "../models/NotificationSettings.js";
import { getIntegrationProvider } from "./integrations.js";
import { isEmailEventEnabled } from "./notificationSettings.js";

export const EMAIL_TYPE_DEFINITIONS = [
  { key: "welcome", label: "Welcome email", eventKey: "new_customer" },
  { key: "order_placed", label: "Order placed (Customer)", eventKey: "order_placed" },
  { key: "order_status", label: "Order status change", eventKey: "order_status" },
  { key: "order_cancelled", label: "Order cancelled", eventKey: "order_cancelled" },
  { key: "order_request", label: "Return / exchange update", eventKey: "order_request" },
  { key: "refund", label: "Refund confirmation", eventKey: "refund" },
  { key: "password_reset", label: "Password reset", eventKey: "password_reset" },
  { key: "admin_new_order", label: "New order alert (Admin)", eventKey: "order_placed" },
  { key: "admin_cancel_request", label: "Cancellation request (Admin)", eventKey: "order_cancelled" },
  { key: "admin_order_request", label: "Return / exchange request (Admin)", eventKey: "order_request" },
  { key: "admin_low_stock_alert", label: "Low-stock alert (Admin)", eventKey: "low_stock" },
  { key: "admin_low_stock_summary", label: "Low stock daily summary (Admin)", eventKey: "low_stock" },
];

export async function getEmailSettings() {
  const doc = await NotificationSettings.findOne({ key: "default" }).lean();
  const events = doc?.events || {};
  const emailToggles = {};
  const eventEmailToggles = {};
  for (const def of EMAIL_TYPE_DEFINITIONS) {
    const explicit = doc?.emailEnabledByType?.[def.key];
    emailToggles[def.key] = typeof explicit === "boolean" ? explicit : true;
    eventEmailToggles[def.key] = events?.[def.eventKey]?.email
      ?? DEFAULT_NOTIFICATION_EVENTS[def.eventKey]?.email
      ?? true;
  }
  return {
    adminNotifyEmail: doc?.adminNotifyEmail || process.env.ADMIN_NOTIFY_EMAIL || "",
    emailToggles,
    eventEmailToggles,
  };
}

async function writeEmailLog(logId, values) {
  try {
    if (logId) {
      return await EmailLog.findByIdAndUpdate(logId, { $set: values }, { new: true, runValidators: true });
    }
    return await EmailLog.create(values);
  } catch (error) {
    console.error("Could not save email log:", error);
    return null;
  }
}

export async function sendEmail({ to, subject, html, type, storeHtml = true, logId = null }) {
  const storedHtml = type === "password_reset" || !storeHtml ? "" : String(html || "");
  const baseLog = {
    to: to || "(none)",
    subject: subject || "(no subject)",
    type: type || "unknown",
    html: storedHtml,
    resendable: Boolean(
      to
      && storedHtml
      && type !== "password_reset"
      && EMAIL_TYPE_DEFINITIONS.some((definition) => definition.key === type),
    ),
    lastAttemptAt: new Date(),
  };
  const saveAttempt = (status, error = "", providerId = "") =>
    writeEmailLog(logId, { ...baseLog, status, error, providerId });

  try {
    if (!to) {
      await saveAttempt("skipped", "Missing recipient email.");
      return { ok: false, skipped: true, error: "Missing recipient email." };
    }
    if (!EMAIL_TYPE_DEFINITIONS.some((definition) => definition.key === type)) {
      const error = `Unsupported email type: ${type || "(missing)"}.`;
      await saveAttempt("failed", error);
      return { ok: false, error };
    }

    const settings = await getEmailSettings();
    if (!isEmailEventEnabled(settings, type)) {
      const error = "Email type or its event is disabled in Admin settings.";
      if (!logId) await saveAttempt("skipped", error);
      return { ok: true, skipped: true, error };
    }

    const integration = await getIntegrationProvider("resend");
    if (!integration.enabled) {
      const error = "Resend is disabled in Admin Integrations.";
      await saveAttempt("skipped", error);
      return { ok: true, skipped: true, error };
    }
    const apiKey = integration.values.apiKey;
    const from = integration.values.from;
    if (!apiKey || !from) {
      const error = !apiKey ? "Resend API key is not configured." : "Resend from address is not configured.";
      await saveAttempt("failed", error);
      return { ok: false, error };
    }

    const resend = new Resend(apiKey);
    const { data, error } = await resend.emails.send({ from, to, subject, html });
    if (error) {
      await saveAttempt("failed", error.message || "Resend error");
      return { ok: false, error: error.message };
    }

    const item = await saveAttempt("sent", "", data?.id || "");
    return { ok: true, id: data?.id, item };
  } catch (error) {
    console.error("sendEmail error (non-fatal):", error);
    await saveAttempt("failed", error.message || "Unexpected email failure");
    return { ok: false, error: error.message };
  }
}

export async function resendEmailLog(logId) {
  const existing = await EmailLog.findById(logId);
  if (!existing) return { ok: false, error: "Email log entry not found." };
  if (existing.status !== "failed") return { ok: false, error: "Only failed emails can be resent." };
  if (existing.type === "password_reset") {
    return { ok: false, error: "Password reset codes cannot be resent. Request a new reset code instead." };
  }
  if (!existing.html) return { ok: false, error: "Stored email body unavailable for resend." };

  const result = await sendEmail({
    to: existing.to,
    subject: existing.subject,
    html: existing.html,
    type: existing.type,
    logId: String(existing._id),
  });
  if (!result.ok || result.skipped) {
    return { ok: false, error: result.error || "Email is disabled in Admin settings." };
  }
  const savedItem = result.item?.toObject ? result.item.toObject() : result.item;
  if (!savedItem) return { ok: true, item: null };
  const item = { ...savedItem };
  delete item.html;
  return { ok: true, item };
}
