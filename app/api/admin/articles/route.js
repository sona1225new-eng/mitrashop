import { requireAdminApi } from "../../../../src/lib/adminAuth.js";
import { connectToDatabase } from "../../../../src/lib/db.js";
import { revalidateStorefront } from "../../../../src/lib/revalidateStorefront.js";
import { articleSchema } from "../../../../src/lib/adminSchemas.js";
import { databaseError, readJson, validationError } from "../../../../src/lib/http.js";
import Article from "../../../../src/models/Article.js";
import { sanitizeArticleContent } from "../../../../src/lib/articleContent.js";

export async function GET(request) {
  const authError = await requireAdminApi();
  if (authError) return authError;
  try {
    await connectToDatabase();
    const query = new URL(request.url).searchParams;
    const page = Math.max(1, Number(query.get("page")) || 1);
    const limit = Math.min(50, Math.max(1, Number(query.get("limit")) || 10));
    const filter = {};
    if (["blog", "tutorial"].includes(query.get("type"))) filter.type = query.get("type");
    if (["draft", "published"].includes(query.get("status"))) filter.status = query.get("status");
    const search = query.get("search")?.trim();
    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.$or = [
        { title: { $regex: escaped, $options: "i" } },
        { slug: { $regex: escaped, $options: "i" } },
      ];
    }
    const [items, total] = await Promise.all([
      Article.find(filter).sort({ updatedAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      Article.countDocuments(filter),
    ]);
    return Response.json({
      items: items.map((item) => ({ ...item, content: sanitizeArticleContent(item.content) })),
      total,
      page,
      pages: Math.max(1, Math.ceil(total / limit)),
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
  const parsed = articleSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);
  parsed.data.content = sanitizeArticleContent(parsed.data.content || "");
  if (parsed.data.status === "published" && !parsed.data.content.replace(/<[^>]*>/g, "").trim()) {
    return Response.json({ error: "Content is required to publish." }, { status: 400 });
  }
  try {
    await connectToDatabase();
    const item = await Article.create(parsed.data);
    revalidateStorefront();
    return Response.json({ item }, { status: 201 });
  } catch (error) {
    if (error.code === 11000) return Response.json({ error: "An article with this slug already exists." }, { status: 409 });
    return databaseError(error);
  }
}
