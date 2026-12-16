import { cache } from "react";
import { connectToDatabase } from "./db.js";
import Category from "../models/Category.js";
import Product from "../models/Product.js";
import { getDefaultProjectKitOption, getProjectFromPrice, getProjectKitOptions } from "./projectKitOptions.js";

function categoryTree(categories, products) {
  const productIds = new Map();
  for (const product of products) {
    const categoryId = String(product.category || "");
    if (!productIds.has(categoryId)) productIds.set(categoryId, []);
    productIds.get(categoryId).push(product.slug);
  }
  const byId = new Map(categories.map((category) => [String(category._id), {
    id: category.slug,
    name: category.name,
    slug: category.slug,
    image: category.image,
    description: category.description,
    aliases: category.aliases || [],
    productIds: productIds.get(String(category._id)) || [],
    subcategories: [],
    parentId: category.parent ? String(category.parent) : null,
    order: category.order,
  }]));
  const roots = [];
  for (const category of categories) {
    const node = byId.get(String(category._id));
    const parent = category.parent ? byId.get(String(category.parent)) : null;
    if (parent) parent.subcategories.push(node);
    else roots.push(node);
  }
  const sortNodes = (nodes) => {
    nodes.sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
    nodes.forEach((node) => sortNodes(node.subcategories));
  };
  sortNodes(roots);
  return roots;
}

export const getStorefrontCatalog = cache(async () => {
  await connectToDatabase();
  const [categories, documents] = await Promise.all([
    Category.find({ active: true }).sort({ order: 1, name: 1 }).lean(),
    Product.find({ status: "published" }).sort({ createdAt: -1 }).lean(),
  ]);
  const categoryNames = new Map(categories.map((category) => [String(category._id), category.name]));
  const products = documents.map((product) => {
    const image = product.images?.[0] || "";
    const kitOptions = product.type === "project"
      ? getProjectKitOptions(product).map((option) => ({
          id: String(option._id || option.id || "standard"),
          name: option.name,
          description: option.description || "",
          price: Number(option.price) || 0,
          mrp: option.mrp ?? null,
          stock: option.stock ?? null,
          sku: option.sku || "",
          includes: option.includes || [],
          enabled: option.enabled !== false,
          isDefault: Boolean(option.isDefault),
          recommended: Boolean(option.recommended),
        }))
      : [];
    const defaultKitOption = product.type === "project"
      ? kitOptions.find((option) => option.isDefault && option.enabled) || kitOptions.find((option) => option.enabled) || kitOptions[0]
      : null;
    return {
      id: product.slug,
      slug: product.slug,
      name: product.name,
      category: categoryNames.get(String(product.category)) || "Shop",
      categoryId: product.category ? String(product.category) : "",
      categorySlug: categories.find((item) => String(item._id) === String(product.category))?.slug || "",
      description: product.description || "",
      image,
      images: product.images || [],
      sku: product.sku || "",
      price: product.type === "project" ? getProjectFromPrice(product) : product.price,
      oldPrice: product.type === "project" ? undefined : product.mrp || undefined,
      mrp: product.type === "project" ? undefined : product.mrp || undefined,
      stock: product.type === "project" ? defaultKitOption?.stock ?? null : product.stock,
      inStock: product.type === "project" ? Boolean(defaultKitOption?.enabled && (defaultKitOption.stock === null || defaultKitOption.stock > 0)) : product.stock > 0,
      brand: product.brand || "",
      type: product.type,
      level: product.level || "Beginner",
      included: product.included || [],
      kitOptions,
      featured: Boolean(product.featured),
      status: product.status,
      rating: String(product.rating || 0),
      reviews: product.reviews || 0,
      views: product.views || 0,
      badge: product.badge || "",
    };
  });
  return { categories: categoryTree(categories, documents), products, error: "" };
});

export async function loadStorefrontCatalog() {
  try {
    return await getStorefrontCatalog();
  } catch (error) {
    console.error("Storefront catalog is unavailable:", error.message);
    return { categories: [], products: [], error: error.message };
  }
}
