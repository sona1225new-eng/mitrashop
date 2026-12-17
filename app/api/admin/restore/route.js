import { getAdminSession, requireAdminApi } from "../../../../src/lib/adminAuth.js";
import { logAdminAudit, verifyAdminPassword } from "../../../../src/lib/adminAudit.js";
import {
  applyRestoreCollections,
  buildBackupZipBuffer,
  parseAndValidateBackupZip,
} from "../../../../src/lib/backupData.js";
import { connectToDatabase } from "../../../../src/lib/db.js";
import { databaseError } from "../../../../src/lib/http.js";
import { revalidateStorefront } from "../../../../src/lib/revalidateStorefront.js";

export async function POST(request) {
  const authError = await requireAdminApi();
  if (authError) return authError;

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const mode = formData.get("mode") === "replace" ? "replace" : "merge";
    const confirmText = String(formData.get("confirmText") || "");
    const password = String(formData.get("password") || "");
    const collectionsRaw = String(formData.get("collections") || "[]");

    let selectedKeys = [];
    try {
      const parsedKeys = JSON.parse(collectionsRaw);
      if (Array.isArray(parsedKeys)) selectedKeys = parsedKeys;
    } catch {}

    if (!file || typeof file.arrayBuffer !== "function") {
      return Response.json({ error: "Upload a valid .zip backup file." }, { status: 400 });
    }

    if (mode === "replace") {
      if (confirmText.trim() !== "DELETE") {
        return Response.json({ error: 'Type "DELETE" to confirm replace restore.' }, { status: 400 });
      }
      const auth = await verifyAdminPassword(password);
      if (!auth.ok) {
        return Response.json({ error: auth.error }, { status: 403 });
      }
    }

    let parsed;
    try {
      parsed = await parseAndValidateBackupZip(await file.arrayBuffer());
    } catch (err) {
      return Response.json({ error: err.message }, { status: 400 });
    }

    await connectToDatabase();
    const session = await getAdminSession();
    const actorEmail = session?.email || "admin";

    // Always create a safety backup before restoring
    const safety = await buildBackupZipBuffer({
      collections: ["everything"],
      actorEmail,
    });
    const safetyBackupBase64 = safety.buffer.toString("base64");

    const summary = await applyRestoreCollections({
      collections: parsed.collections,
      selectedKeys,
      mode,
    });

    revalidateStorefront();
    await logAdminAudit({
      action: "backup_restore",
      actorEmail,
      details: { mode, summary },
    });

    return Response.json({
      restored: true,
      mode,
      summary,
      safetyBackupFilename: `mitra-shop-safety-backup-${new Date().toISOString().slice(0, 10)}.zip`,
      safetyBackupBase64,
    });
  } catch (error) {
    return databaseError(error);
  }
}
