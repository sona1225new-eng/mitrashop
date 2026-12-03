import { connectToDatabase } from "../../../../src/lib/db.js";
import { databaseError } from "../../../../src/lib/http.js";
import Article from "../../../../src/models/Article.js";
import { sanitizeArticleContent } from "../../../../src/lib/articleContent.js";

export async function GET(_request, context) {
  try {
    await connectToDatabase();
    const { slug } = await context.params;
    const item = await Article.findOne({ slug, status: "published" }).lean();
    if (!item) return Response.json({ error: "Article not found." }, { status: 404 });
    return Response.json({ item: { ...item, content: sanitizeArticleContent(item.content) } });
  } catch (error) {
    return databaseError(error);
  }
}
