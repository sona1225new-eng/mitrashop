import { requireAdminApi } from "../../../../../src/lib/adminAuth.js";
import { connectToDatabase } from "../../../../../src/lib/db.js";
import { revalidateStorefront } from "../../../../../src/lib/revalidateStorefront.js";
import { articleSchema } from "../../../../../src/lib/adminSchemas.js";
import { databaseError, readJson, validationError } from "../../../../../src/lib/http.js";
import Article from "../../../../../src/models/Article.js";
import mongoose from "mongoose";

export async function PATCH(request, context) {
  const authError = await requireAdminApi();
  if (authError) return authError;
  const { data: body, error: bodyError } = await readJson(request);
  if (bodyError) return Response.json({ error: bodyError }, { status: 400 });
  const parsed = articleSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);
  try {
    await connectToDatabase();
    const { id } = await context.params;
    if (!mongoose.isValidObjectId(id)) return Response.json({ error: "Invalid article id." }, { status: 400 });
    const item = await Article.findByIdAndUpdate(id, parsed.data, { new: true, runValidators: true });
    if (!item) return Response.json({ error: "Article not found." }, { status: 404 });
    revalidateStorefront();
    return Response.json({ item });
  } catch (error) {
    if (error.code === 11000) return Response.json({ error: "An article with this slug already exists." }, { status: 409 });
    return databaseError(error);
  }
}

export async function DELETE(request, context) {
  const authError = await requireAdminApi();
  if (authError) return authError;
  try {
    await connectToDatabase();
    const { id } = await context.params;
    if (!mongoose.isValidObjectId(id)) return Response.json({ error: "Invalid article id." }, { status: 400 });
    const item = await Article.findByIdAndDelete(id);
    if (!item) return Response.json({ error: "Article not found." }, { status: 404 });
    revalidateStorefront();
    return Response.json({ ok: true });
  } catch (error) {
    return databaseError(error);
  }
}
