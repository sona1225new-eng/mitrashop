import { connectToDatabase } from "../src/lib/db.js";
import Article from "../src/models/Article.js";
import Category from "../src/models/Category.js";
import Product from "../src/models/Product.js";
import { absoluteUrl } from "../src/lib/seo.js";
import { SEO_PAGE_DEFINITIONS } from "../src/lib/seoDefaults.js";
import { CALCULATORS } from "../src/lib/calculators.js";

export const dynamic = "force-dynamic";

export default async function sitemap() {
  const now = new Date();
  const staticEntries = [
    ...SEO_PAGE_DEFINITIONS.map(({ path }) => ({
      url: absoluteUrl(path),
      lastModified: now,
      changeFrequency: path === "/blog" ? "daily" : "weekly",
      priority: path === "/" || path === "/landing-page-two" ? 1 : 0.6,
    })),
    {
      url: absoluteUrl("/calculators"),
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.7,
    },
    ...CALCULATORS.map((calc) => ({
      url: absoluteUrl(`/calculators/${calc.slug}`),
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.7,
    })),
  ];
  try {
    await connectToDatabase();
    const [products, categories, articles] = await Promise.all([
      Product.find({ status: "published" }).select("slug updatedAt").lean(),
      Category.find({ active: true }).select("slug updatedAt").lean(),
      Article.find({ status: "published" }).select("slug updatedAt").lean(),
    ]);
    return [
      ...staticEntries,
      ...categories.map((category) => ({
        url: absoluteUrl(`/category/${category.slug}`),
        lastModified: category.updatedAt || now,
        changeFrequency: "weekly",
        priority: 0.7,
      })),
      ...products.map((product) => ({
        url: absoluteUrl(`/product/${product.slug}`),
        lastModified: product.updatedAt || now,
        changeFrequency: "weekly",
        priority: 0.8,
      })),
      ...articles.map((article) => ({
        url: absoluteUrl(`/blog/${article.slug}`),
        lastModified: article.updatedAt || now,
        changeFrequency: "monthly",
        priority: 0.7,
      })),
    ];
  } catch (error) {
    console.error("Could not load catalog records for sitemap:", error.message);
    return staticEntries;
  }
}
