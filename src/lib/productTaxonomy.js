function categoryId(category) {
  return String(category?._id || category || "");
}

export function getCategoryRoot(category, categories) {
  let current = categories.find((entry) => categoryId(entry) === categoryId(category));
  if (!current) return null;
  const visited = new Set();
  while (current.parent) {
    const currentId = categoryId(current);
    if (visited.has(currentId)) return null;
    visited.add(currentId);
    const parentId = categoryId(current.parent);
    const parent = categories.find((entry) => categoryId(entry) === parentId);
    if (!parent) return null;
    current = parent;
  }
  return current;
}

export function getCategoryDepth(category, categories) {
  let current = categories.find((entry) => categoryId(entry) === categoryId(category));
  let depth = 0;
  const visited = new Set();
  while (current?.parent) {
    const currentId = categoryId(current);
    if (visited.has(currentId)) return depth;
    visited.add(currentId);
    current = categories.find((entry) => categoryId(entry) === categoryId(current.parent));
    depth += 1;
  }
  return depth;
}

function resolveCategoryReference(values, categories, label) {
  const byId = new Map(categories.map((category) => [categoryId(category).toLowerCase(), category]));
  const bySlug = new Map(categories.map((category) => [String(category.slug || "").toLowerCase(), category]));
  const byName = new Map();
  for (const category of categories) {
    const name = String(category.name || "").trim().toLowerCase();
    byName.set(name, [...(byName.get(name) || []), category]);
  }

  let ambiguousName = "";
  let notFound = "";
  for (const [index, rawValue] of values.entries()) {
    const value = String(rawValue || "").trim();
    if (!value) continue;
    if (/^[a-f\d]{24}$/i.test(value)) {
      const match = byId.get(value.toLowerCase());
      if (match) return { category: match, error: "" };
      notFound = `${label} ID not found: ${value}.`;
      continue;
    }
    const normalized = value.toLowerCase();
    if (bySlug.has(normalized)) return { category: bySlug.get(normalized), error: "" };
    const matches = byName.get(normalized) || [];
    if (matches.length === 1) return { category: matches[0], error: "" };
    if (matches.length > 1) ambiguousName = value;
    else notFound = index === 0
      ? `${label} ID not found: ${value}.`
      : `${label} was not found. Use an existing category ID, slug, or name.`;
  }
  if (ambiguousName) return { category: null, error: `${label} name is ambiguous; use its category ID or slug.` };
  return { category: null, error: notFound };
}

export function resolveBulkImportCategory(data, categories) {
  const categoryValues = [data.categoryId, data.categoryName, data.category];
  const subcategoryValues = [data.subcategoryId, data.subcategoryName, data.subcategory];
  const categorySpecified = categoryValues.some((value) => String(value || "").trim());
  const subcategorySpecified = subcategoryValues.some((value) => String(value || "").trim());

  const resolvedCategory = categorySpecified
    ? resolveCategoryReference(categoryValues, categories, "Category")
    : { category: null, error: "" };
  const resolvedSubcategory = subcategorySpecified
    ? resolveCategoryReference(subcategoryValues, categories, "Subcategory")
    : { category: null, error: "" };
  if (resolvedCategory.error) return { category: null, subcategory: null, error: resolvedCategory.error };
  if (resolvedSubcategory.error) return { category: null, subcategory: null, error: resolvedSubcategory.error };

  const selectedCategory = resolvedCategory.category;
  const selectedSubcategory = resolvedSubcategory.category;
  const root = selectedCategory
    ? getCategoryRoot(selectedCategory, categories)
    : selectedSubcategory
      ? getCategoryRoot(selectedSubcategory, categories)
      : null;
  if (!root && (selectedCategory || selectedSubcategory)) {
    return { category: null, subcategory: null, error: "Category hierarchy is invalid; repair the category parent first." };
  }

  if (selectedCategory && selectedSubcategory) {
    const subcategoryRoot = getCategoryRoot(selectedSubcategory, categories);
    if (categoryId(root) !== categoryId(subcategoryRoot) || categoryId(root) === categoryId(selectedSubcategory)) {
      return { category: null, subcategory: null, error: "Subcategory must belong to the selected category." };
    }
  }

  const inferredSubcategory = selectedCategory && categoryId(selectedCategory) !== categoryId(root)
    ? selectedCategory
    : null;
  return {
    category: root,
    subcategory: selectedSubcategory || inferredSubcategory,
    error: "",
  };
}

export function resolveProductFormCategories(item, categories) {
  const itemCategory = categories.find((category) => categoryId(category) === categoryId(item?.category));
  const itemSubcategory = categories.find((category) => categoryId(category) === categoryId(item?.subcategory));
  const root = itemCategory ? getCategoryRoot(itemCategory, categories) : null;
  const subcategory = itemSubcategory || (itemCategory && root && categoryId(root) !== categoryId(itemCategory) ? itemCategory : null);
  return {
    category: root ? categoryId(root) : categoryId(item?.category),
    subcategory: subcategory ? categoryId(subcategory) : "",
  };
}

