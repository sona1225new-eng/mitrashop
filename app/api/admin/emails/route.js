import { requireAdminApi } from "../../../../src/lib/adminAuth.js";
import { connectToDatabase } from "../../../../src/lib/db.js";
import { EMAIL_TYPE_DEFINITIONS, getEmailSettings } from "../../../../src/lib/email.js";
import { databaseError } from "../../../../src/lib/http.js";
import EmailLog from "../../../../src/models/EmailLog.js";

export async function GET(request) {
  const authError = await requireAdminApi();
  if (authError) return authError;

  try {
    await connectToDatabase();
    await EmailLog.updateMany(
      { type: "password_reset", html: { $ne: "" } },
      { $set: { html: "", resendable: false } },
    );
    const params = new URL(request.url).searchParams;
    const page = Math.max(1, Number(params.get("page")) || 1);
    const limit = Math.min(50, Math.max(1, Number(params.get("limit")) || 20));
    const status = params.get("status");
    const type = params.get("type");
    const filter = {};
    if (status && ["sent", "failed", "skipped"].includes(status)) filter.status = status;
    if (type) filter.type = type;

    const [logs, total, settings] = await Promise.all([
      EmailLog.find(filter).select("-html").sort({ lastAttemptAt: -1, createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      EmailLog.countDocuments(filter),
      getEmailSettings(),
    ]);
    const items = logs.map((item) => ({
      ...item,
      canResend: item.status === "failed" && item.type !== "password_reset" && item.resendable !== false,
    }));

    return Response.json({
      items,
      total,
      page,
      pages: Math.max(1, Math.ceil(total / limit)),
      settings,
      typeDefinitions: EMAIL_TYPE_DEFINITIONS,
    });
  } catch (error) {
    return databaseError(error);
  }
}
