import { requireAdminApi } from "../../../../src/lib/adminAuth.js";
import { connectToDatabase } from "../../../../src/lib/db.js";
import { revalidateStorefront } from "../../../../src/lib/revalidateStorefront.js";
import { categorySchema } from "../../../../src/lib/adminSchemas.js";
import { databaseError, readJson, validationError } from "../../../../src/lib/http.js";
import Category from "../../../../src/models/Category.js";
import mongoose from "mongoose";

export async function GET() {
  const authError = await requireAdminApi();
  if (authError) return authError;
  try {
    await connectToDatabase();
    const items = await Category.find().populate("parent", "name slug").sort({ order: 1, name: 1 }).lean();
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
      if (!mongoose.isValidObjectId(parsed.data.parent) || !(await Category.exists({ _id: parsed.data.parent }))) {
        return Response.json({ error: "Parent category was not found." }, { status: 400 });
      }
    }
    const item = await Category.create(parsed.data);
    revalidateStorefront();
    return Response.json({ item }, { status: 201 });
  } catch (error) {
    if (error.code === 11000) return Response.json({ error: "A category with this slug already exists." }, { status: 409 });
    return databaseError(error);
  }
}
