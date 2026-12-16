import { v2 as cloudinary } from "cloudinary";
import { requireAdminApi, getAdminSession } from "../../../../../src/lib/adminAuth.js";
import { connectToDatabase } from "../../../../../src/lib/db.js";
import { databaseError } from "../../../../../src/lib/http.js";
import { getIntegrationProvider } from "../../../../../src/lib/integrations.js";
import Media from "../../../../../src/models/Media.js";

export async function POST() {
  const authError = await requireAdminApi();
  if (authError) return authError;
  try {
    const integration = await getIntegrationProvider("cloudinary");
    if (!integration.enabled) {
      return Response.json({ error: "Cloudinary is disabled in Admin Settings → Integrations." }, { status: 503 });
    }
    const { cloudName, apiKey, apiSecret } = integration.values || {};
    if (!cloudName || !apiKey || !apiSecret) {
      return Response.json({ error: "Cloudinary credentials are not configured." }, { status: 503 });
    }

    cloudinary.config({ cloud_name: cloudName, api_key: apiKey, api_secret: apiSecret });
    const response = await cloudinary.api.resources({
      type: "upload",
      resource_type: "image",
      max_results: 100,
    });
    const resources = Array.isArray(response?.resources) ? response.resources : [];
    await connectToDatabase();
    const session = await getAdminSession();

    let imported = 0;
    let skipped = 0;

    for (const res of resources) {
      const url = res.secure_url || res.url;
      const publicId = res.public_id || "";
      if (!url) continue;
      const exists = await Media.exists({
        $or: [
          ...(publicId ? [{ publicId }] : []),
          { url },
        ],
      });
      if (exists) {
        skipped += 1;
        continue;
      }
      const baseName = publicId.split("/").pop() || "Cloudinary image";
      await Media.create({
        url,
        publicId,
        name: baseName.replace(/[-_]+/g, " "),
        alt: "",
        tags: Array.isArray(res.tags) ? res.tags : [],
        folder: "Other",
        size: Number(res.bytes) || 0,
        width: Number(res.width) || 0,
        height: Number(res.height) || 0,
        format: String(res.format || ""),
        uploadedBy: session?.email || "sync",
        createdAt: res.created_at ? new Date(res.created_at) : new Date(),
      });
      imported += 1;
    }

    return Response.json({ imported, skipped, total: resources.length });
  } catch (error) {
    return databaseError(error);
  }
}
