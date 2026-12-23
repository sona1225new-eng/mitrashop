import mongoose from "mongoose";

export async function validateProductCategories(categoryId, subcategoryId, Category, { disallowReadyMadeProjects = false } = {}) {
  if (!categoryId && !subcategoryId) return "";
  if (!categoryId || !mongoose.isValidObjectId(categoryId)) {
    return "Select an existing parent category.";
  }

  const parent = await Category.findById(categoryId).select("parent slug").lean();
  if (!parent || parent.parent) return "Select an existing parent category.";
  if (disallowReadyMadeProjects && parent.slug === "ready-made-projects") {
    return "Ready-made projects category cannot be used for standard products.";
  }
  if (!subcategoryId) return "";
  if (!mongoose.isValidObjectId(subcategoryId)) return "Select an existing subcategory.";

  let current = await Category.findById(subcategoryId).select("parent").lean();
  const visited = new Set();
  while (current?.parent) {
    const currentId = String(current._id);
    if (visited.has(currentId)) break;
    visited.add(currentId);
    if (String(current.parent) === String(parent._id)) return "";
    current = await Category.findById(current.parent).select("parent").lean();
  }
  return "Subcategory must belong to the selected category.";
}
