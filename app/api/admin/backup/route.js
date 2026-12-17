import { getAdminSession, requireAdminApi } from "../../../../src/lib/adminAuth.js";
import { logAdminAudit } from "../../../../src/lib/adminAudit.js";
import { BACKUP_COLLECTION_KEYS, buildBackupZipBuffer } from "../../../../src/lib/backupData.js";
import { connectToDatabase } from "../../../../src/lib/db.js";
import { databaseError, readJson } from "../../../../src/lib/http.js";

export async function POST(request) {
  const authError = await requireAdminApi();
  if (authError) return authError;

  const { data: body, error: bodyError } = await readJson(request);
  if (bodyError) return Response.json({ error: bodyError }, { status: 400 });

  const requested = Array.isArray(body.collections) && body.collections.length
    ? body.collections
    : ["everything"];
  const validKeys = requested.includes("everything")
    ? BACKUP_COLLECTION_KEYS
    : requested.filter((k) => BACKUP_COLLECTION_KEYS.includes(k));

  if (!validKeys.length) {
    return Response.json({ error: "Select at least one collection to back up." }, { status: 400 });
  }

  try {
    await connectToDatabase();
    const session = await getAdminSession();
    const { buffer, manifest } = await buildBackupZipBuffer({
      collections: validKeys,
      actorEmail: session?.email || "admin",
    });

    await logAdminAudit({
      action: "backup_create",
      actorEmail: session?.email || "admin",
      details: { collections: manifest.collections, counts: manifest.counts },
    });

    const stamp = new Date().toISOString().slice(0, 10);
    return new Response(buffer, {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="mitra-shop-backup-${stamp}.zip"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return databaseError(error);
  }
}
