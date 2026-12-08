import { requireAdminApi } from "../../../../src/lib/adminAuth.js";
import { connectToDatabase } from "../../../../src/lib/db.js";
import { revalidateStorefront } from "../../../../src/lib/revalidateStorefront.js";
import { productSchema } from "../../../../src/lib/adminSchemas.js";
import { databaseError, readJson, validationError } from "../../../../src/lib/http.js";
import Category from "../../../../src/models/Category.js";
import Product from "../../../../src/models/Product.js";
import mongoose from "mongoose";

export async function GET(request) {
  const authError = await requireAdminApi();
  if (authError) return authError;
  try {
    await connectToDatabase();
    const query = new URL(request.url).searchParams;
    const page = Math.max(1, Number(query.get("page")) || 1);
    const limit = Math.min(50, Math.max(1, Number(query.get("limit")) || 10));
    const filter = {};
    if (query.get("status")) filter.status = query.get("status");
    if (query.get("type")) filter.type = query.get("type");
    if (query.get("category")) filter.category = query.get("category");
    if (query.get("stock") === "out") filter.stock = 0;
    if (query.get("stock") === "low") {
      filter.stock = { $gt: 0 };
      filter.$expr = { $lte: ["$stock", { $ifNull: ["$lowStockThreshold", 5] }] };
    }
    const search = query.get("search")?.trim();
    if (search) filter.$or = [
      { name: { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" } },
      { slug: { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" } },
      { brand: { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" } },
    ];
    const [items, total] = await Promise.all([
      Product.find(filter).populate("category", "name slug").sort({ updatedAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      Product.countDocuments(filter),
    ]);
    return Response.json({ items, total, page, pages: Math.max(1, Math.ceil(total / limit)) });
  } catch (error) {
    return databaseError(error);
  }
}

export async function POST(request) {
  const authError = await requireAdminApi();
  if (authError) return authError;
  const { data: body, error: bodyError } = await readJson(request);
  if (bodyError) return Response.json({ error: bodyError }, { status: 400 });
  const parsed = productSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);
  try {
    await connectToDatabase();
    if (!mongoose.isValidObjectId(parsed.data.category)) {
      return Response.json({ error: "Select an existing category." }, { status: 400 });
    }
    if (!(await Category.exists({ _id: parsed.data.category }))) {
      return Response.json({ error: "Select an existing category." }, { status: 400 });
    }
    const product = await Product.create(parsed.data);
    revalidateStorefront();
    return Response.json({ item: product }, { status: 201 });
  } catch (error) {
    if (error.code === 11000) return Response.json({ error: "A product with this slug already exists." }, { status: 409 });
    return databaseError(error);
  }
}
