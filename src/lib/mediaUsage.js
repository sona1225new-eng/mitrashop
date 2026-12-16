import Product from "../models/Product.js";
import Category from "../models/Category.js";
import Article from "../models/Article.js";

function escapeRegex(value) {
  return String(value || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function findMediaUsage(url) {
  if (!url) return [];
  const escaped = escapeRegex(url);
  const [products, categories, articles] = await Promise.all([
    Product.find({ $or: [{ images: url }, { shareImage: url }] })
      .select("name type slug")
      .lean(),
    Category.find({ image: url }).select("name slug").lean(),
    Article.find({
      $or: [
        { coverImage: url },
        { shareImage: url },
        { content: { $regex: escaped } },
      ],
    }).select("title type slug").lean(),
  ]);

  const usage = [];
  products.forEach((item) => {
    usage.push({
      kind: item.type === "project" ? "Project" : "Product",
      title: item.name,
      href: item.type === "project" ? "/admin/projects" : "/admin/products",
    });
  });
  categories.forEach((item) => {
    usage.push({
      kind: "Category",
      title: item.name,
      href: "/admin/categories",
    });
  });
  articles.forEach((item) => {
    usage.push({
      kind: item.type === "tutorial" ? "Tutorial" : "Blog",
      title: item.title,
      href: `/admin/articles/${item._id}/edit`,
    });
  });
  return usage;
}

export async function detachMediaFromContent(url) {
  if (!url) return;
  await Promise.all([
    Product.updateMany({ images: url }, { $pull: { images: url } }),
    Product.updateMany({ shareImage: url }, { $set: { shareImage: "" } }),
    Category.updateMany({ image: url }, { $set: { image: "" } }),
    Article.updateMany({ coverImage: url }, { $set: { coverImage: "" } }),
    Article.updateMany({ shareImage: url }, { $set: { shareImage: "" } }),
  ]);
}
