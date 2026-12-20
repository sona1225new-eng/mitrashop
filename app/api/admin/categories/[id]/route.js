import { requireAdminApi } from "../../../../../src/lib/adminAuth.js";
import { connectToDatabase } from "../../../../../src/lib/db.js";
import { revalidateStorefront } from "../../../../../src/lib/revalidateStorefront.js";
import { categorySchema } from "../../../../../src/lib/adminSchemas.js";
import { databaseError, readJson, validationError } from "../../../../../src/lib/http.js";
import Category from "../../../../../src/models/Category.js";
import Product from "../../../../../src/models/Product.js";
import mongoose from "mongoose";

export async function PATCH(request, context) {
  const authError = await requireAdminApi();
  if (authError) return authError;
  const { data: body, error: bodyError } = await readJson(request);
  if (bodyError) return Response.json({ error: bodyError }, { status: 400 });
  const parsed = categorySchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);
  try {
    await connectToDatabase();
    const { id } = await context.params;
    if (!mongoose.isValidObjectId(id)) return Response.json({ error: "Invalid category id." }, { status: 400 });
    if (parsed.data.parent === id) return Response.json({ error: "A category cannot be its own parent." }, { status: 400 });
    if (parsed.data.parent) {
      if (!mongoose.isValidObjectId(parsed.data.parent)) return Response.json({ error: "Invalid parent category." }, { status: 400 });
      let cursor = await Category.findById(parsed.data.parent).select("parent").lean();
      if (!cursor) return Response.json({ error: "Parent category was not found." }, { status: 400 });
      const visited = new Set();
      while (cursor) {
        const cursorId = String(cursor._id);
        if (cursorId === id || visited.has(cursorId)) {
          return Response.json({ error: "A category cannot be moved under one of its descendants." }, { status: 400 });
        }
        visited.add(cursorId);
        cursor = cursor.parent ? await Category.findById(cursor.parent).select("parent").lean() : null;
      }
    }
    const item = await Category.findByIdAndUpdate(id, parsed.data, { new: true, runValidators: true });
    if (!item) return Response.json({ error: "Category not found." }, { status: 404 });
    revalidateStorefront();
    return Response.json({ item });
  } catch (error) {
    if (error.code === 11000) return Response.json({ error: "A category with this slug already exists." }, { status: 409 });
    return databaseError(error);
  }
}

export async function DELETE(request, context) {
  const authError = await requireAdminApi();
  if (authError) return authError;
  try {
    await connectToDatabase();
    const { id } = await context.params;
    if (!mongoose.isValidObjectId(id)) return Response.json({ error: "Invalid category id." }, { status: 400 });
    const [item, children, products] = await Promise.all([
      Category.findById(id),
      Category.exists({ parent: id }),
      Product.exists({ $or: [{ category: id }, { subcategory: id }] }),
    ]);
    if (!item) return Response.json({ error: "Category not found." }, { status: 404 });
    if (children || products) {
      const blockers = [children && "subcategories", products && "products"].filter(Boolean);
      return Response.json({ error: `Cannot delete this category because it still has ${blockers.join(" and ")}. Move or delete them first.` }, { status: 409 });
    }
    await item.deleteOne();
    revalidateStorefront();
    return Response.json({ ok: true });
  } catch (error) {
    return databaseError(error);
  }
}
