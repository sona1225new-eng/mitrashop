export function getAdminCategoryParentId(category) {
  return String(category?.parent?._id || category?.parent || "");
}

function compareCategoryOrder(left, right) {
  const orderDifference = Number(left.order || 0) - Number(right.order || 0);
  return orderDifference || String(left.name || "").localeCompare(String(right.name || ""));
}

export function buildAdminCategoryRows(categories) {
  const nodes = categories.map((category) => ({ ...category, subcategories: [] }));
  const nodesById = new Map(nodes.map((category) => [String(category._id), category]));
  const roots = [];

  nodes.forEach((category) => {
    const parentId = getAdminCategoryParentId(category);
    const parent = parentId ? nodesById.get(parentId) : null;
    if (parent && parent !== category) parent.subcategories.push(category);
    else roots.push(category);
  });

  const rows = [];
  const visited = new Set();
  function visit(category, depth) {
    const id = String(category._id);
    if (visited.has(id)) return;
    visited.add(id);
    category.subcategories.sort(compareCategoryOrder);
    rows.push({ ...category, depth, subcategoryCount: category.subcategories.length });
    category.subcategories.forEach((subcategory) => visit(subcategory, depth + 1));
  }

  roots.sort(compareCategoryOrder).forEach((category) => visit(category, 0));
  nodes.sort(compareCategoryOrder).forEach((category) => visit(category, 0));
  return rows;
}

export function canSetAdminCategoryParent(categories, categoryId, parentId) {
  if (!parentId) return true;
  const category = categories.find((entry) => String(entry._id) === String(categoryId));
  const parent = categories.find((entry) => String(entry._id) === String(parentId));
  if (!parent || parent.parent || String(parent._id) === String(categoryId)) return false;
  if (category && categories.some((entry) => getAdminCategoryParentId(entry) === String(categoryId))) return false;
  return true;
}

export function getAdminCategoryParentOptions(categories, item) {
  return categories
    .filter((category) => !category.parent && String(category._id) !== String(item?._id || ""))
    .filter((category) => canSetAdminCategoryParent(categories, item?._id, category._id))
    .sort(compareCategoryOrder);
}
