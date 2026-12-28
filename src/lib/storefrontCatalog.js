import { cache } from "react";
import { connectToDatabase } from "./db.js";
import Category from "../models/Category.js";
import Product from "../models/Product.js";
import { getDefaultProjectKitOption, getProjectFromPrice, getProjectKitOptions } from "./projectKitOptions.js";
import { formatSpecifications } from "./productSpecifications.js";
import { sanitizeRichHtml } from "./articleContent.js";

export function categoryTree(categories, products) {
  const productIds = new Map();
  for (const product of products) {
    const categoryId = String(product.subcategory || product.category || "");
    if (!productIds.has(categoryId)) productIds.set(categoryId, []);
    productIds.get(categoryId).push(product.slug);
  }
  const byId = new Map(categories.map((category) => [String(category._id), {
    id: category.slug,
    name: category.name,
    slug: category.slug,
    image: category.image,
    description: /<\/?[a-z][\s\S]*>/i.test(String(category.description || ""))
      ? sanitizeRichHtml(category.description)
      : (category.description || ""),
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
  const collectDescendantProducts = (node) => {
    const ids = [...node.productIds];
    for (const child of node.subcategories) ids.push(...collectDescendantProducts(child));
    if (!node.parentId) node.productIds = [...new Set(ids)];
    return ids;
  };
  roots.forEach(collectDescendantProducts);
  return roots;
}

function toShortPlainText(html, maxLen = 180) {
  const plain = String(html || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
  if (!plain) return "";
  return plain.length > maxLen ? `${plain.slice(0, maxLen - 1).trim()}…` : plain;
}

export const getStorefrontCatalog = cache(async () => {
  await connectToDatabase();
  const [categories, documents] = await Promise.all([
    Category.find({ active: true }).sort({ order: 1, name: 1 }).lean(),
    Product.find({ status: "published" }).sort({ createdAt: -1 }).lean(),
  ]);
  const categoryNames = new Map(categories.map((category) => [String(category._id), category.name]));
  const categoryById = new Map(categories.map((category) => [String(category._id), category]));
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
    const category = categoryById.get(String(product.category || ""));
    const subcategory = categoryById.get(String(product.subcategory || ""));
    return {
      id: product.slug,
      slug: product.slug,
      name: product.name,
      shortName: product.shortName || "",
      category: categoryNames.get(String(product.category)) || "Shop",
      categoryId: product.category ? String(product.category) : "",
      categorySlug: category?.slug || "",
      subcategory: subcategory?.name || "",
      subcategoryId: product.subcategory ? String(product.subcategory) : "",
      subcategorySlug: subcategory?.slug || "",
      description: product.description
        ? (/<\/?[a-z][\s\S]*>/i.test(String(product.description))
            ? sanitizeRichHtml(product.description)
            : String(product.description))
        : "",
      shortDescription: toShortPlainText(product.description),
      specifications: formatSpecifications(product.specifications),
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
