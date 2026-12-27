import { z } from "zod";
import { requireAdminApi } from "../../../../../src/lib/adminAuth.js";
import { connectToDatabase } from "../../../../../src/lib/db.js";
import { revalidateStorefront } from "../../../../../src/lib/revalidateStorefront.js";
import { bulkImportRowSchema } from "../../../../../src/lib/adminSchemas.js";
import { databaseError, readJson, validationError } from "../../../../../src/lib/http.js";
import { resolveBulkImportCategory } from "../../../../../src/lib/bulkImportCategories.js";
import { parseCsv, REQUIRED_PRODUCT_IMPORT_HEADERS } from "../../../../../src/lib/csvParser.js";
import Category from "../../../../../src/models/Category.js";
import Product from "../../../../../src/models/Product.js";
import ProductSlugRedirect from "../../../../../src/models/ProductSlugRedirect.js";

const MAX_CSV_BYTES = 2 * 1024 * 1024;
const MAX_CSV_ROWS = 500;
const requestSchema = z.object({
  mode: z.enum(["preview", "commit"]),
  csv: z.string(),
  duplicateAction: z.enum(["skip", "update"]),
});

function responseRow(entry) {
  return {
    rowNumber: entry.rowNumber,
    name: entry.data?.name || entry.values.name || "",
    slug: entry.data?.slug || entry.values.slug || "",
    categoryId: entry.category?._id ? String(entry.category._id) : entry.data?.categoryId || "",
    category: entry.category?.name || entry.data?.categoryName || entry.data?.category || "",
    subcategoryId: entry.subcategory?._id ? String(entry.subcategory._id) : entry.data?.subcategoryId || "",
    subcategory: entry.subcategory?.name || entry.data?.subcategoryName || entry.data?.subcategory || "",
    price: entry.data?.price ?? entry.values.price ?? "",
    stock: entry.data?.stock ?? entry.values.stock ?? "",
    sku: entry.data?.sku || entry.values.sku || "",
    status: entry.status,
    action: entry.existing ? "update" : entry.status === "valid" ? "add" : "",
    reason: entry.reason || (entry.existing ? "Existing product will be updated." : ""),
  };
}

async function prepareRows(parsedCsv, duplicateAction) {
  const entries = parsedCsv.rows.map((row) => {
    if (row.hasExtraCells) {
      return { ...row, values: row.values, status: "invalid", reason: "This row has more cells than the header." };
    }
    const values = {
      ...row.values,
      shortName: row.values.shortname || row.values["short name"] || "",
      categoryId: row.values.categoryid || row.values["category id"] || "",
      categoryName: row.values.categoryname || "",
      category: row.values.category || "",
      subcategoryId: row.values.subcategoryid || row.values["subcategory id"] || "",
      subcategoryName: row.values.subcategoryname || "",
      subcategory: row.values.subcategory || "",
      status: row.values.status || "",
      imageUrl: row.values.imageurl || "",
      specifications: row.values.specifications || "",
    };
    const parsed = bulkImportRowSchema.safeParse(values);
    if (!parsed.success) {
      return {
        ...row,
        values: row.values,
        status: "invalid",
        reason: parsed.error.issues[0]?.message || "Invalid row data.",
      };
    }
    return { ...row, values: row.values, data: parsed.data, status: "valid", reason: "", category: null, existing: null };
  });

  const validEntries = entries.filter((entry) => entry.status === "valid");
  if (!validEntries.length) return entries;

  const categories = await Category.find().select("_id name slug parent").lean();
  for (const entry of validEntries) {
    const result = resolveBulkImportCategory(entry.data, categories);
    if (result.error) {
      entry.status = "invalid";
      entry.reason = result.error;
    } else {
      entry.category = result.category;
      entry.subcategory = result.subcategory;
    }
  }

  const seenSlugs = new Map();
  const seenSkus = new Map();
  for (const entry of validEntries) {
    if (entry.status !== "valid") continue;
    const duplicateRow = seenSlugs.get(entry.data.slug)
      || (entry.data.sku ? seenSkus.get(entry.data.sku) : null);
    if (duplicateRow) {
      entry.status = "invalid";
      entry.reason = `Duplicate slug or SKU in this CSV (also row ${duplicateRow}).`;
      continue;
    }
    seenSlugs.set(entry.data.slug, entry.rowNumber);
    if (entry.data.sku) seenSkus.set(entry.data.sku, entry.rowNumber);
  }

  const categorizedEntries = validEntries.filter((entry) => entry.status === "valid");
  if (!categorizedEntries.length) return entries;
  const slugs = categorizedEntries.map((entry) => entry.data.slug);
  const redirectedSlugs = new Set((await ProductSlugRedirect.find({ oldSlug: { $in: slugs } }).select("oldSlug").lean())
    .map((redirect) => redirect.oldSlug));
  for (const entry of categorizedEntries) {
    if (redirectedSlugs.has(entry.data.slug)) {
      entry.status = "invalid";
      entry.reason = "This slug is reserved to preserve an older project URL.";
    }
  }
  const importableEntries = categorizedEntries.filter((entry) => entry.status === "valid");
  if (!importableEntries.length) return entries;
  const importableSlugs = importableEntries.map((entry) => entry.data.slug);
  const skus = importableEntries.map((entry) => entry.data.sku).filter(Boolean);
  const duplicateConditions = [{ slug: { $in: importableSlugs } }];
  if (skus.length) duplicateConditions.push({ sku: { $in: skus } });
  const existingProducts = await Product.find({ $or: duplicateConditions })
    .select("_id name slug sku type")
    .lean();

  for (const entry of importableEntries) {
    const matchesById = new Map(existingProducts
      .filter((product) => product.slug === entry.data.slug || (entry.data.sku && product.sku === entry.data.sku))
      .map((product) => [String(product._id), product]));
    const matches = [...matchesById.values()];
    if (!matches.length) continue;
    if (duplicateAction === "skip") {
      entry.status = "skipped";
      entry.reason = "A product with this slug or SKU already exists.";
      continue;
    }
    if (matches.length > 1) {
      entry.status = "invalid";
      entry.reason = "The slug and SKU match different existing items; resolve the conflict first.";
      continue;
    }
    if (matches[0].type !== "product") {
      entry.status = "invalid";
      entry.reason = "This slug or SKU belongs to a ready-made project and cannot be updated as a product.";
      continue;
    }
    entry.existing = matches[0];
  }

  return entries;
}

export async function POST(request) {
  const authError = await requireAdminApi();
  if (authError) return authError;
  const { data: body, error: bodyError } = await readJson(request);
  if (bodyError) return Response.json({ error: bodyError }, { status: 400 });
  const parsedBody = requestSchema.safeParse(body);
  if (!parsedBody.success) return validationError(parsedBody.error);
  if (Buffer.byteLength(parsedBody.data.csv, "utf8") > MAX_CSV_BYTES) {
    return Response.json({ error: "CSV must be 2 MB or smaller." }, { status: 413 });
  }

  let parsedCsv;
  try {
    parsedCsv = parseCsv(parsedBody.data.csv);
  } catch (error) {
    return Response.json({ error: error.message }, { status: 400 });
  }
  const missingHeaders = REQUIRED_PRODUCT_IMPORT_HEADERS.filter((header) => !parsedCsv.headers.includes(header));
  const hasCategoryColumn = ["categoryid", "category id", "categoryname", "category", "subcategoryid", "subcategory id", "subcategoryname", "subcategory"].some((header) => parsedCsv.headers.includes(header));
  if (missingHeaders.length || !hasCategoryColumn) {
    if (!hasCategoryColumn) missingHeaders.push("categoryId, categoryName, subcategoryId, subcategoryName, or category");
  }
  if (missingHeaders.length) {
    return Response.json({ error: `CSV is missing required columns: ${missingHeaders.join(", ")}.` }, { status: 400 });
  }
  if (parsedCsv.rows.length > MAX_CSV_ROWS) {
    return Response.json({ error: `CSV can contain up to ${MAX_CSV_ROWS} product rows.` }, { status: 400 });
  }

  try {
    await connectToDatabase();
    const rows = await prepareRows(parsedCsv, parsedBody.data.duplicateAction);
    if (parsedBody.data.mode === "preview") {
      return Response.json({ rows: rows.map(responseRow) });
    }

    let added = 0;
    let updated = 0;
    let failed = rows.filter((entry) => entry.status === "invalid").length;
    let skipped = rows.filter((entry) => entry.status === "skipped").length;
    const errors = rows
      .filter((entry) => entry.status === "invalid")
      .map((entry) => ({ row: entry.rowNumber, reason: entry.reason }));
    const validEntries = rows.filter((entry) => entry.status === "valid");
    const updateFields = (entry) => {
      const fields = {
        name: entry.data.name,
        shortName: entry.data.shortName || "",
        slug: entry.data.slug,
        category: entry.category?._id || null,
        subcategory: entry.subcategory?._id || null,
        price: entry.data.price,
        mrp: entry.data.mrp,
        stock: entry.data.stock,
        sku: entry.data.sku,
        description: entry.data.description,
        specifications: entry.data.specifications,
        images: entry.data.imageUrl ? [entry.data.imageUrl] : [],
        type: "product",
      };
      if (entry.data.status) fields.status = entry.data.status;
      return fields;
    };

    for (let offset = 0; offset < validEntries.length; offset += 25) {
      const batch = validEntries.slice(offset, offset + 25);
      const results = await Promise.allSettled(batch.map(async (entry) => {
        if (entry.existing) {
          const result = await Product.updateOne(
            { _id: entry.existing._id },
            { $set: updateFields(entry) },
            { runValidators: true },
          );
          if (!result.matchedCount) throw new Error("The existing product no longer exists.");
          return "updated";
        }
        await Product.create({
          ...updateFields(entry),
          status: entry.data.status || "draft",
          lowStockThreshold: 5,
        });
        return "added";
      }));

      results.forEach((result, index) => {
        if (result.status === "fulfilled") {
          if (result.value === "added") added += 1;
          else updated += 1;
          return;
        }
        const error = result.reason;
        if (error?.code === 11000) {
          failed += 1;
          errors.push({ row: batch[index].rowNumber, reason: "A product with this slug already exists." });
          return;
        }
        if (error?.name === "ValidationError" || error?.message === "The existing product no longer exists.") {
          failed += 1;
          errors.push({ row: batch[index].rowNumber, reason: error.message });
          return;
        }
        throw error;
      });
    }

    if (added || updated) revalidateStorefront();
    return Response.json({ added, updated, failed, skipped, errors });
  } catch (error) {
    return databaseError(error);
  }
}
