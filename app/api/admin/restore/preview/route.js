import { getAdminSession, requireAdminApi } from "../../../../../src/lib/adminAuth.js";
import { logAdminAudit } from "../../../../../src/lib/adminAudit.js";
import { parseAndValidateBackupZip, previewBackupCollections } from "../../../../../src/lib/backupData.js";
import { connectToDatabase } from "../../../../../src/lib/db.js";
import { databaseError } from "../../../../../src/lib/http.js";

export async function POST(request) {
  const authError = await requireAdminApi();
  if (authError) return authError;

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    if (!file || typeof file.arrayBuffer !== "function") {
      return Response.json({ error: "Upload a valid .zip backup file." }, { status: 400 });
    }
    if (file.size > 50 * 1024 * 1024) {
      return Response.json({ error: "Backup file must be 50 MB or smaller." }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    let parsed;
    try {
      parsed = await parseAndValidateBackupZip(arrayBuffer);
    } catch (err) {
      return Response.json({ error: err.message }, { status: 400 });
    }

    await connectToDatabase();
    const preview = await previewBackupCollections(parsed.collections);
    const session = await getAdminSession();
    await logAdminAudit({
      action: "backup_restore_preview",
      actorEmail: session?.email || "admin",
      details: { collections: preview.map((p) => p.key) },
    });

    return Response.json({
      manifest: parsed.manifest,
      preview,
    });
  } catch (error) {
    return databaseError(error);
  }
}
