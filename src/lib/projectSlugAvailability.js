import { connectToDatabase } from "./db.js";
import { chooseUniqueProjectSlug, slugifyProjectTitle } from "./projectSlugs.js";
import Product from "../models/Product.js";
import ProductSlugRedirect from "../models/ProductSlugRedirect.js";

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function getAvailableProjectSlug(value, productId = null, reservedSlugs = new Set()) {
  await connectToDatabase();
  const baseSlug = slugifyProjectTitle(value);
  const pattern = new RegExp(`^${escapeRegExp(baseSlug)}(?:-[0-9]+)?$`);
  const productFilter = { slug: pattern };
  const redirectFilter = { oldSlug: pattern };
  if (productId) {
    productFilter._id = { $ne: productId };
    redirectFilter.productId = { $ne: productId };
  }
  const [products, redirects] = await Promise.all([
    Product.find(productFilter).select("slug").lean(),
    ProductSlugRedirect.find(redirectFilter).select("oldSlug").lean(),
  ]);
  const occupied = new Set([
    ...products.map((product) => product.slug),
    ...redirects.map((redirect) => redirect.oldSlug),
    ...reservedSlugs,
  ]);
  return chooseUniqueProjectSlug(baseSlug, occupied);
}

export async function resolveProjectSlugRedirect(oldSlug) {
  await connectToDatabase();
  const redirect = await ProductSlugRedirect.findOne({ oldSlug }).select("productId").lean();
  if (!redirect) return null;
  const product = await Product.findById(redirect.productId).select("slug").lean();
  if (!product || product.slug === oldSlug) return null;
  return product.slug;
}
