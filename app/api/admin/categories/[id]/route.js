import { requireAdminApi } from "../../../../../src/lib/adminAuth.js";
import { connectToDatabase } from "../../../../../src/lib/db.js";
import { revalidateStorefront } from "../../../../../src/lib/revalidateStorefront.js";
import { categorySchema } from "../../../../../src/lib/adminSchemas.js";
import { databaseError, readJson, validationError } from "../../../../../src/lib/http.js";
import Category from "../../../../../src/models/Category.js";
import Product from "../../../../../src/models/Product.js";
import { sanitizeRichHtml } from "../../../../../src/lib/articleContent.js";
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
    const current = await Category.findById(id).select("parent").lean();
    if (!current) return Response.json({ error: "Category not found." }, { status: 404 });
    if (parsed.data.parent) {
      if (!mongoose.isValidObjectId(parsed.data.parent)) return Response.json({ error: "Invalid parent category." }, { status: 400 });
      if (new mongoose.Types.ObjectId(parsed.data.parent).equals(current._id)) {
        return Response.json({ error: "A category cannot be its own parent." }, { status: 400 });
      }
      const parent = await Category.findById(parsed.data.parent).select("parent").lean();
      if (!parent) return Response.json({ error: "Parent category was not found." }, { status: 400 });
      if (parent.parent) return Response.json({ error: "Subcategories cannot have their own subcategories." }, { status: 400 });
      if (await Category.exists({ parent: id })) {
        return Response.json({ error: "Move this category's subcategories before making it a subcategory." }, { status: 400 });
      }
    }
    const item = await Category.findByIdAndUpdate(
      id,
      { ...parsed.data, description: sanitizeRichHtml(parsed.data.description || "") },
      { new: true, runValidators: true },
    );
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
  let body = {};
  if (request.body) {
    const parsedBody = await readJson(request);
    if (parsedBody.error) return Response.json({ error: parsedBody.error }, { status: 400 });
    body = parsedBody.data || {};
  }
  try {
    await connectToDatabase();
    const { id } = await context.params;
    if (!mongoose.isValidObjectId(id)) return Response.json({ error: "Invalid category id." }, { status: 400 });
    const session = await mongoose.startSession();
    let responseError = null;
    try {
      await session.withTransaction(async () => {
        const item = await Category.findById(id).session(session);
        if (!item) {
          responseError = { error: "Category not found.", status: 404 };
          return;
        }
        const [children, productCount] = await Promise.all([
          Category.find({ parent: id }).select("_id").session(session).lean(),
          Product.countDocuments({ $or: [{ category: id }, { subcategory: id }] }).session(session),
        ]);
        if ((children.length || productCount) && !body?.targetCategoryId) {
          responseError = {
            error: "Choose another top-level category to move the contents before deleting.",
            status: 409,
            counts: { subcategories: children.length, products: productCount },
          };
          return;
        }
        if (body?.targetCategoryId) {
          if (!mongoose.isValidObjectId(body.targetCategoryId)) {
            responseError = { error: "Choose a different top-level category.", status: 400 };
            return;
          }
          const target = await Category.findById(body.targetCategoryId).select("parent").session(session).lean();
          if (!target || target.parent || new mongoose.Types.ObjectId(body.targetCategoryId).equals(item._id)) {
            responseError = { error: "Choose an existing top-level category.", status: 400 };
            return;
          }
          if (item.parent) {
            await Product.updateMany(
              { subcategory: id },
              { $set: { category: body.targetCategoryId, subcategory: null } },
              { session },
            );
            await Product.updateMany(
              { category: id },
              { $set: { category: body.targetCategoryId } },
              { session },
            );
          } else {
            await Category.updateMany({ parent: id }, { $set: { parent: body.targetCategoryId } }, { session });
            await Product.updateMany({ category: id }, { $set: { category: body.targetCategoryId } }, { session });
          }
        }
        await item.deleteOne({ session });
      });
    } finally {
      await session.endSession();
    }
    if (responseError) {
      return Response.json({
        error: responseError.error,
        ...(responseError.counts ? { counts: responseError.counts } : {}),
      }, { status: responseError.status });
    }
    revalidateStorefront();
    return Response.json({ ok: true });
  } catch (error) {
    return databaseError(error);
  }
}
