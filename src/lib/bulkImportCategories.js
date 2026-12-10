function categoryObjectId(value) {
  const text = String(value || "").trim();
  return /^[a-f\d]{24}$/i.test(text) ? text.toLowerCase() : "";
}

export function resolveBulkImportCategory(data, categories) {
  const byId = new Map(categories.map((category) => [String(category._id).toLowerCase(), category]));
  for (const reference of [data.categoryId, data.category]) {
    const id = categoryObjectId(reference);
    if (id && byId.has(id)) return { category: byId.get(id), error: "" };
  }

  const bySlug = new Map(categories.map((category) => [category.slug.toLowerCase(), category]));
  const byName = new Map();
  for (const category of categories) {
    const name = category.name.trim().toLowerCase();
    byName.set(name, [...(byName.get(name) || []), category]);
  }

  let ambiguousName = "";
  const fallbacks = [data.categoryName, data.category, data.categoryId]
    .map((value) => String(value || "").trim().toLowerCase())
    .filter(Boolean);
  for (const fallback of fallbacks) {
    if (bySlug.has(fallback)) return { category: bySlug.get(fallback), error: "" };
    const matches = byName.get(fallback) || [];
    if (matches.length === 1) return { category: matches[0], error: "" };
    if (matches.length > 1) ambiguousName = fallback;
  }

  if (ambiguousName) {
    return { category: null, error: "Category name is ambiguous; use its category ID or slug." };
  }
  const missingId = [data.categoryId, data.category]
    .find((reference) => categoryObjectId(reference));
  const unresolvedCategoryId = data.categoryId || missingId;
  if (unresolvedCategoryId) return { category: null, error: `Category ID not found: ${unresolvedCategoryId}.` };
  return { category: null, error: "Category was not found. Use an existing category ID, slug, or name." };
}
