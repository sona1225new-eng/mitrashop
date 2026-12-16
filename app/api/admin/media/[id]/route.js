import mongoose from "mongoose";
import { v2 as cloudinary } from "cloudinary";
import { requireAdminApi } from "../../../../../src/lib/adminAuth.js";
import { connectToDatabase } from "../../../../../src/lib/db.js";
import { databaseError, readJson } from "../../../../../src/lib/http.js";
import { getIntegrationProvider } from "../../../../../src/lib/integrations.js";
import { detachMediaFromContent, findMediaUsage } from "../../../../../src/lib/mediaUsage.js";
import { revalidateStorefront } from "../../../../../src/lib/revalidateStorefront.js";
import Media, { MEDIA_FOLDERS } from "../../../../../src/models/Media.js";

export async function GET(_request, context) {
  const authError = await requireAdminApi();
  if (authError) return authError;
  try {
    await connectToDatabase();
    const { id } = await context.params;
    if (!mongoose.isValidObjectId(id)) return Response.json({ error: "Invalid media id." }, { status: 400 });
    const item = await Media.findById(id).lean();
    if (!item) return Response.json({ error: "Media item not found." }, { status: 404 });
    const whereUsed = await findMediaUsage(item.url);
    return Response.json({ item, whereUsed });
  } catch (error) {
    return databaseError(error);
  }
}

export async function PATCH(request, context) {
  const authError = await requireAdminApi();
  if (authError) return authError;
  const { data: body, error: bodyError } = await readJson(request);
  if (bodyError) return Response.json({ error: bodyError }, { status: 400 });
  try {
    await connectToDatabase();
    const { id } = await context.params;
    if (!mongoose.isValidObjectId(id)) return Response.json({ error: "Invalid media id." }, { status: 400 });
    const updates = {};
    if (typeof body.name === "string") updates.name = body.name.trim().slice(0, 240) || "Untitled image";
    if (typeof body.alt === "string") updates.alt = body.alt.trim().slice(0, 300);
    if (MEDIA_FOLDERS.includes(body.folder)) updates.folder = body.folder;
    if (body.tags !== undefined) {
      updates.tags = Array.isArray(body.tags)
        ? body.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 20)
        : String(body.tags || "").split(",").map((t) => t.trim()).filter(Boolean).slice(0, 20);
    }
    const item = await Media.findByIdAndUpdate(id, updates, { new: true, runValidators: true }).lean();
    if (!item) return Response.json({ error: "Media item not found." }, { status: 404 });
    return Response.json({ item });
  } catch (error) {
    return databaseError(error);
  }
}

export async function DELETE(request, context) {
  const authError = await requireAdminApi();
  if (authError) return authError;
  try {
    await connectToDatabase();
    const { id } = await context.params;
    if (!mongoose.isValidObjectId(id)) return Response.json({ error: "Invalid media id." }, { status: 400 });
    const item = await Media.findById(id).lean();
    if (!item) return Response.json({ error: "Media item not found." }, { status: 404 });

    const force = new URL(request.url).searchParams.get("force") === "true";
    const whereUsed = await findMediaUsage(item.url);
    if (whereUsed.length > 0 && !force) {
      return Response.json({
        requiresConfirm: true,
        usageCount: whereUsed.length,
        whereUsed,
      });
    }

    if (item.publicId) {
      try {
        const integration = await getIntegrationProvider("cloudinary");
        const { cloudName, apiKey, apiSecret } = integration.values || {};
        if (integration.enabled && cloudName && apiKey && apiSecret) {
          cloudinary.config({ cloud_name: cloudName, api_key: apiKey, api_secret: apiSecret });
          await cloudinary.uploader.destroy(item.publicId, { resource_type: "image" });
        }
      } catch (err) {
        console.error("Cloudinary delete failed:", err?.message || err);
      }
    }

    await detachMediaFromContent(item.url);
    await Media.findByIdAndDelete(id);
    revalidateStorefront();
    return Response.json({ deleted: true, detachedCount: whereUsed.length });
  } catch (error) {
    return databaseError(error);
  }
}
