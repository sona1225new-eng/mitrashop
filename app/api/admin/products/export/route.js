import { requireAdminApi } from "../../../../../src/lib/adminAuth.js";
import { createAdminProductFilter } from "../../../../../src/lib/adminProductFilters.js";
import { connectToDatabase } from "../../../../../src/lib/db.js";
import { databaseError } from "../../../../../src/lib/http.js";
import { PRODUCT_CSV_HEADERS, serializeCsv } from "../../../../../src/lib/csvParser.js";
import { formatSpecifications } from "../../../../../src/lib/productSpecifications.js";
import Product from "../../../../../src/models/Product.js";

export async function GET(request) {
  const authError = await requireAdminApi();
  if (authError) return authError;
  try {
    await connectToDatabase();
    const query = new URL(request.url).searchParams;
    const scope = query.get("scope") || "filtered";
    if (scope !== "filtered" && scope !== "all") {
      return Response.json({ error: "Export scope must be filtered or all." }, { status: 400 });
    }

    const filter = createAdminProductFilter(query, {
      type: "product",
      includeFilters: scope === "filtered",
    });
    const products = await Product.find(filter)
      .populate("category", "name")
      .populate("subcategory", "name")
      .sort({ createdAt: -1, _id: -1 })
      .lean();
    const rows = products.map((product) => [
      product.name,
      product.shortName || "",
      product.slug,
      product.category?._id ? String(product.category._id) : "",
      product.category?.name || "",
      product.subcategory?._id ? String(product.subcategory._id) : "",
      product.subcategory?.name || "",
      product.price,
      product.mrp ?? "",
      product.stock,
      product.sku,
      product.status,
      product.description,
      formatSpecifications(product.specifications),
      product.images?.[0] || "",
      product.createdAt ? new Date(product.createdAt).toISOString() : "",
    ]);
    const csv = serializeCsv([PRODUCT_CSV_HEADERS, ...rows], { includeBom: true });
    const date = new Date().toISOString().slice(0, 10);
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="mitra-shop-products-${date}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return databaseError(error);
  }
}
