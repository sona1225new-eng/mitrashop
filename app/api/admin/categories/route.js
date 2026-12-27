import { requireAdminApi } from "../../../../src/lib/adminAuth.js";
import { connectToDatabase } from "../../../../src/lib/db.js";
import { revalidateStorefront } from "../../../../src/lib/revalidateStorefront.js";
import { categorySchema } from "../../../../src/lib/adminSchemas.js";
import { databaseError, readJson, validationError } from "../../../../src/lib/http.js";
import Category from "../../../../src/models/Category.js";
import Product from "../../../../src/models/Product.js";
import { sanitizeRichHtml } from "../../../../src/lib/articleContent.js";
import mongoose from "mongoose";

export async function GET() {
  const authError = await requireAdminApi();
  if (authError) return authError;
  try {
    await connectToDatabase();
    const [categories, productCounts] = await Promise.all([
      Category.find().populate("parent", "name slug").sort({ order: 1, name: 1 }).lean(),
      Product.aggregate([
        {
          $facet: {
            categories: [{ $group: { _id: "$category", count: { $sum: 1 } } }],
            subcategories: [{ $group: { _id: "$subcategory", count: { $sum: 1 } } }],
          },
        },
      ]),
    ]);
    const categoryCounts = new Map(productCounts[0].categories.map((entry) => [String(entry._id), entry.count]));
    const subcategoryCounts = new Map(productCounts[0].subcategories.map((entry) => [String(entry._id), entry.count]));
    const items = categories.map((category) => ({
      ...category,
      productCount: (category.parent ? subcategoryCounts : categoryCounts).get(String(category._id)) || 0,
    }));
    return Response.json({ items });
  } catch (error) {
    return databaseError(error);
  }
}

export async function POST(request) {
  const authError = await requireAdminApi();
  if (authError) return authError;
  const { data: body, error: bodyError } = await readJson(request);
  if (bodyError) return Response.json({ error: bodyError }, { status: 400 });
  const parsed = categorySchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);
  try {
    await connectToDatabase();
    if (parsed.data.parent) {
      if (!mongoose.isValidObjectId(parsed.data.parent)) {
        return Response.json({ error: "Invalid parent category." }, { status: 400 });
      }
      const parent = await Category.findById(parsed.data.parent).select("parent").lean();
      if (!parent) {
        return Response.json({ error: "Parent category was not found." }, { status: 400 });
      }
      if (parent.parent) return Response.json({ error: "Subcategories cannot have their own subcategories." }, { status: 400 });
    }
    const item = await Category.create({
      ...parsed.data,
      description: sanitizeRichHtml(parsed.data.description || ""),
    });
    revalidateStorefront();
    return Response.json({ item }, { status: 201 });
  } catch (error) {
    if (error.code === 11000) return Response.json({ error: "A category with this slug already exists." }, { status: 409 });
    return databaseError(error);
  }
}
