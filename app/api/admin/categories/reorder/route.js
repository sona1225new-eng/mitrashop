import { requireAdminApi } from "../../../../../src/lib/adminAuth.js";
import { connectToDatabase } from "../../../../../src/lib/db.js";
import { revalidateStorefront } from "../../../../../src/lib/revalidateStorefront.js";
import { databaseError, readJson } from "../../../../../src/lib/http.js";
import Category from "../../../../../src/models/Category.js";
import mongoose from "mongoose";

export async function PATCH(request) {
  const authError = await requireAdminApi();
  if (authError) return authError;
  const { data: body, error: bodyError } = await readJson(request);
  if (bodyError) return Response.json({ error: bodyError }, { status: 400 });
  if (!Array.isArray(body?.categoryIds) || body.categoryIds.some((id) => !mongoose.isValidObjectId(id))
    || new Set(body.categoryIds).size !== body.categoryIds.length) {
    return Response.json({ error: "Provide a unique ordered list of category IDs." }, { status: 400 });
  }
  try {
    await connectToDatabase();
    const categories = await Category.find({ _id: { $in: body.categoryIds } }).select("_id parent").lean();
    if (categories.length !== body.categoryIds.length) {
      return Response.json({ error: "One or more categories were not found." }, { status: 404 });
    }
    const parentIds = new Set(categories.map((category) => String(category.parent || "")));
    if (parentIds.size !== 1) {
      return Response.json({ error: "Only categories with the same parent can be reordered." }, { status: 400 });
    }
    const [siblingParent] = categories;
    const allSiblings = await Category.find({ parent: siblingParent.parent || null }).select("_id").lean();
    const orderedIds = new Set(body.categoryIds);
    if (allSiblings.length !== body.categoryIds.length || allSiblings.some((category) => !orderedIds.has(String(category._id)))) {
      return Response.json({ error: "Include every sibling category when saving the order." }, { status: 400 });
    }
    const writes = body.categoryIds.map((id, order) => ({
      updateOne: { filter: { _id: id }, update: { $set: { order } } },
    }));
    await Category.bulkWrite(writes, { ordered: true });
    revalidateStorefront();
    return Response.json({ ok: true });
  } catch (error) {
    return databaseError(error);
  }
}
