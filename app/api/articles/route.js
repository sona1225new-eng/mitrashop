import { connectToDatabase } from "../../../src/lib/db.js";
import { databaseError } from "../../../src/lib/http.js";
import Article from "../../../src/models/Article.js";

export async function GET(request) {
  try {
    await connectToDatabase();
    const query = new URL(request.url).searchParams;
    const limit = Math.min(100, Math.max(1, Number(query.get("limit")) || 12));
    const filter = { status: "published" };
    if (["blog", "tutorial"].includes(query.get("type"))) filter.type = query.get("type");
    const items = await Article.find(filter)
      .select("title slug type excerpt coverImage author createdAt")
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();
    return Response.json({ items });
  } catch (error) {
    return databaseError(error);
  }
}
