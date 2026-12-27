import { requireAdminApi } from "../../../../src/lib/adminAuth.js";
import { connectToDatabase } from "../../../../src/lib/db.js";
import { revalidateStorefront } from "../../../../src/lib/revalidateStorefront.js";
import { productSchema } from "../../../../src/lib/adminSchemas.js";
import { databaseError, readJson, validationError } from "../../../../src/lib/http.js";
import { createAdminProductFilter, createAdminProductSort } from "../../../../src/lib/adminProductFilters.js";
import { getAvailableProjectSlug } from "../../../../src/lib/projectSlugAvailability.js";
import Category from "../../../../src/models/Category.js";
import Product from "../../../../src/models/Product.js";
import ProductSlugRedirect from "../../../../src/models/ProductSlugRedirect.js";
import { syncLegacyProjectFields } from "../../../../src/lib/projectKitOptions.js";
import { validateProductCategories } from "../../../../src/lib/validateProductCategories.js";
import { sanitizeRichHtml } from "../../../../src/lib/articleContent.js";

export async function GET(request) {
  const authError = await requireAdminApi();
  if (authError) return authError;
  try {
    await connectToDatabase();
    const query = new URL(request.url).searchParams;
    const page = Math.max(1, Number(query.get("page")) || 1);
    const limit = Math.min(50, Math.max(1, Number(query.get("limit")) || 10));
    const filter = createAdminProductFilter(query);
    const [items, total] = await Promise.all([
      Product.find(filter)
        .populate("category", "name slug parent")
        .populate("subcategory", "name slug parent")
        .sort(createAdminProductSort(query)).skip((page - 1) * limit).limit(limit).lean(),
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
    const categoryError = await validateProductCategories(parsed.data.category, parsed.data.subcategory, Category, {
      disallowReadyMadeProjects: parsed.data.type === "product",
    });
    if (categoryError) return Response.json({ error: categoryError }, { status: 400 });
    const data = syncLegacyProjectFields({
      ...parsed.data,
      description: sanitizeRichHtml(parsed.data.description || ""),
    });
    if (data.type === "project") {
      data.slug = await getAvailableProjectSlug(data.slug);
    } else if (await ProductSlugRedirect.exists({ oldSlug: data.slug })) {
      return Response.json({ error: "This slug is reserved to preserve an existing project URL." }, { status: 409 });
    }
    const product = await Product.create(data);
    revalidateStorefront();
    return Response.json({ item: product }, { status: 201 });
  } catch (error) {
    if (error.code === 11000) return Response.json({ error: "A product with this slug already exists." }, { status: 409 });
    return databaseError(error);
  }
}
