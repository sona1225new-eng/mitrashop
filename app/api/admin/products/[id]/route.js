import { requireAdminApi } from "../../../../../src/lib/adminAuth.js";
import { connectToDatabase } from "../../../../../src/lib/db.js";
import { revalidateStorefront } from "../../../../../src/lib/revalidateStorefront.js";
import { productSchema } from "../../../../../src/lib/adminSchemas.js";
import { databaseError, readJson, validationError } from "../../../../../src/lib/http.js";
import Product from "../../../../../src/models/Product.js";
import Category from "../../../../../src/models/Category.js";
import mongoose from "mongoose";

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
    if (!(await Category.exists({ _id: parsed.data.category }))) {
      return Response.json({ error: "Select an existing category." }, { status: 400 });
    }
    const item = await Product.findByIdAndUpdate(id, parsed.data, { new: true, runValidators: true });
    if (!item) return Response.json({ error: "Product not found." }, { status: 404 });
    revalidateStorefront();
    return Response.json({ item });
  } catch (error) {
    if (error.code === 11000) return Response.json({ error: "A product with this slug already exists." }, { status: 409 });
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
    revalidateStorefront();
    return Response.json({ ok: true });
  } catch (error) {
    return databaseError(error);
  }
}
