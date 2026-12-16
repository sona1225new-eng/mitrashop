import { requireAdminApi, getAdminSession } from "../../../../src/lib/adminAuth.js";
import { connectToDatabase } from "../../../../src/lib/db.js";
import { databaseError, readJson } from "../../../../src/lib/http.js";
import Media, { MEDIA_FOLDERS } from "../../../../src/models/Media.js";

export async function GET(request) {
  const authError = await requireAdminApi();
  if (authError) return authError;
  try {
    await connectToDatabase();
    const query = new URL(request.url).searchParams;
    const page = Math.max(1, Number(query.get("page")) || 1);
    const limit = Math.min(60, Math.max(1, Number(query.get("limit")) || 24));
    const filter = {};
    const folder = query.get("folder")?.trim();
    if (folder && MEDIA_FOLDERS.includes(folder)) filter.folder = folder;

    const dateRange = query.get("date")?.trim();
    if (dateRange === "today") {
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      filter.createdAt = { $gte: start };
    } else if (dateRange === "7d") {
      filter.createdAt = { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) };
    } else if (dateRange === "30d") {
      filter.createdAt = { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) };
    }

    const search = query.get("search")?.trim();
    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regex = { $regex: escaped, $options: "i" };
      filter.$or = [{ name: regex }, { alt: regex }, { tags: regex }];
    }

    const [items, total] = await Promise.all([
      Media.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      Media.countDocuments(filter),
    ]);

    return Response.json({
      items,
      total,
      page,
      pages: Math.max(1, Math.ceil(total / limit)),
      hasMore: page * limit < total,
    });
  } catch (error) {
    return databaseError(error);
  }
}

export async function POST(request) {
  const authError = await requireAdminApi();
  if (authError) return authError;
  const { data: body, error: bodyError } = await readJson(request);
  if (bodyError) return Response.json({ error: bodyError }, { status: 400 });
  const url = String(body.url || "").trim();
  if (!url) return Response.json({ error: "Media URL is required." }, { status: 400 });
  try {
    await connectToDatabase();
    const publicId = String(body.publicId || "").trim();
    const existing = publicId
      ? await Media.findOne({ $or: [{ publicId }, { url }] }).lean()
      : await Media.findOne({ url }).lean();
    if (existing) return Response.json({ item: existing, duplicate: true }, { status: 200 });

    const session = await getAdminSession();
    const folder = MEDIA_FOLDERS.includes(body.folder) ? body.folder : "Other";
    const tags = Array.isArray(body.tags)
      ? body.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 20)
      : String(body.tags || "").split(",").map((t) => t.trim()).filter(Boolean).slice(0, 20);

    const item = await Media.create({
      url,
      publicId,
      name: String(body.name || "Untitled image").trim().slice(0, 240) || "Untitled image",
      alt: String(body.alt || "").trim().slice(0, 300),
      tags,
      folder,
      size: Math.max(0, Number(body.size) || 0),
      width: Math.max(0, Number(body.width) || 0),
      height: Math.max(0, Number(body.height) || 0),
      format: String(body.format || "").trim().slice(0, 30),
      uploadedBy: session?.email || "admin",
    });
    return Response.json({ item }, { status: 201 });
  } catch (error) {
    return databaseError(error);
  }
}
