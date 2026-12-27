import { requireAdminApi } from "../../../../../src/lib/adminAuth.js";
import { connectToDatabase } from "../../../../../src/lib/db.js";
import { revalidateStorefront } from "../../../../../src/lib/revalidateStorefront.js";
import { productSchema } from "../../../../../src/lib/adminSchemas.js";
import { databaseError, readJson, validationError } from "../../../../../src/lib/http.js";
import { getAvailableProjectSlug } from "../../../../../src/lib/projectSlugAvailability.js";
import Product from "../../../../../src/models/Product.js";
import ProductSlugRedirect from "../../../../../src/models/ProductSlugRedirect.js";
import Category from "../../../../../src/models/Category.js";
import mongoose from "mongoose";
import { syncLegacyProjectFields } from "../../../../../src/lib/projectKitOptions.js";
import { validateProductCategories } from "../../../../../src/lib/validateProductCategories.js";
import { sanitizeRichHtml } from "../../../../../src/lib/articleContent.js";

export async function PATCH(request, context) {
  const authError = await requireAdminApi();
  if (authError) return authError;
  const { data: body, error: bodyError } = await readJson(request);
  if (bodyError) return Response.json({ error: bodyError }, { status: 400 });
  const parsed = productSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);
  try {
    await connectToDatabase();
    const { id } = await context.params;
    if (!mongoose.isValidObjectId(id)) return Response.json({ error: "Invalid product id." }, { status: 400 });
    const existing = await Product.findById(id).select("slug type category").lean();
    if (!existing) return Response.json({ error: "Product not found." }, { status: 404 });
    const changingCategory = String(existing.category || "") !== String(parsed.data.category || "");
    const categoryError = await validateProductCategories(parsed.data.category, parsed.data.subcategory, Category, {
      disallowReadyMadeProjects: parsed.data.type === "product" && changingCategory,
    });
    if (categoryError) return Response.json({ error: categoryError }, { status: 400 });
    const data = syncLegacyProjectFields({
      ...parsed.data,
      description: sanitizeRichHtml(parsed.data.description || ""),
    });
    if (data.type === "project") {
      data.slug = await getAvailableProjectSlug(data.slug, existing._id);
    } else if (await ProductSlugRedirect.exists({ oldSlug: data.slug, productId: { $ne: existing._id } })) {
      return Response.json({ error: "This slug is reserved to preserve an existing project URL." }, { status: 409 });
    }

    const shouldRedirectOldSlug = Boolean(
      existing.slug
      && existing.slug !== data.slug
      && (existing.type === "project" || data.type === "project"),
    );
    if (shouldRedirectOldSlug) {
      await ProductSlugRedirect.findOneAndUpdate(
        { oldSlug: existing.slug, productId: existing._id },
        { $setOnInsert: { oldSlug: existing.slug, productId: existing._id } },
        { upsert: true },
      );
    }

    const item = await Product.findOneAndUpdate(
      { _id: existing._id, slug: existing.slug },
      data,
      { new: true, runValidators: true },
    );
    if (!item) return Response.json({ error: "This item changed while you were editing it. Reload and try again." }, { status: 409 });
    await ProductSlugRedirect.deleteOne({ oldSlug: data.slug, productId: existing._id });
    revalidateStorefront();
    return Response.json({ item });
  } catch (error) {
    if (error.code === 11000) {
      return Response.json({ error: "A product slug already exists or is reserved for an older project URL." }, { status: 409 });
    }
    return databaseError(error);
  }
}

export async function DELETE(request, context) {
  const authError = await requireAdminApi();
  if (authError) return authError;
  try {
    await connectToDatabase();
    const { id } = await context.params;
    if (!mongoose.isValidObjectId(id)) return Response.json({ error: "Invalid product id." }, { status: 400 });
    const item = await Product.findByIdAndDelete(id);
    if (!item) return Response.json({ error: "Product not found." }, { status: 404 });
    await ProductSlugRedirect.deleteMany({ productId: item._id });
    revalidateStorefront();
    return Response.json({ ok: true });
  } catch (error) {
    return databaseError(error);
  }
}
