import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { pdfCategories, readyMadeProjectsCategory } from "../src/categoriesData.js";
import { products } from "../src/catalogData.js";
import { connectToDatabase } from "../src/lib/db.js";
import Category from "../src/models/Category.js";
import Product from "../src/models/Product.js";
import ProductSlugRedirect from "../src/models/ProductSlugRedirect.js";
import Admin from "../src/models/Admin.js";

const uri = process.env.MONGODB_URI;
const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const adminPassword = process.env.ADMIN_PASSWORD;
if (!uri || !adminEmail || !adminPassword) {
  throw new Error("Set MONGODB_URI, ADMIN_EMAIL, and ADMIN_PASSWORD in .env.local before seeding.");
}
if (adminPassword.length < 12) {
  throw new Error("ADMIN_PASSWORD must be at least 12 characters.");
}

function flattenCategories(nodes, parent = null, depth = 0, entries = []) {
  nodes.forEach((node, index) => {
    entries.push({ source: node, parent, depth, order: index });
    flattenCategories(node.subcategories || [], node.slug, depth + 1, entries);
  });
  return entries;
}

const categorySources = flattenCategories([
  ...pdfCategories,
  readyMadeProjectsCategory,
]);

try {
  await connectToDatabase();
  const categoryBySlug = new Map();
  for (const { source, parent, order } of categorySources) {
    const parentDocument = parent ? categoryBySlug.get(parent) : null;
    const category = await Category.findOneAndUpdate(
      { slug: source.slug },
      {
        $setOnInsert: {
          name: source.name,
          slug: source.slug,
          parent: parentDocument?._id || null,
          image: source.image || "",
          description: source.description || "",
          aliases: source.aliases || [],
          order,
          active: true,
          isDemo: true,
        },
      },
      { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
    );
    categoryBySlug.set(source.slug, category);
  }

  const memberships = new Map();
  const collectMemberships = (nodes, depth = 0) => {
    nodes.forEach((category) => {
      for (const productId of category.productIds || []) {
        const existing = memberships.get(productId);
        if (!existing || depth > existing.depth) memberships.set(productId, { slug: category.slug, depth });
      }
      collectMemberships(category.subcategories || [], depth + 1);
    });
  };
  collectMemberships(pdfCategories);

  const projectCategory = categoryBySlug.get(readyMadeProjectsCategory.slug);
  let skippedRedirectedProjects = 0;
  const flatProducts = [
    ...products.featured.map((item) => ({ ...item, featured: true })),
    ...products.recommended.map((item) => ({ ...item, featured: false })),
    ...products.latest.map((item) => ({ ...item, featured: false })),
    ...products.readyMadeProjects.map((item) => ({ ...item, featured: false, category: "Ready-made Projects" })),
  ];
  for (const item of flatProducts) {
    const isProject = item.category === "Ready-made Projects";
    if (isProject && await ProductSlugRedirect.exists({ oldSlug: item.slug || item.id })) {
      skippedRedirectedProjects += 1;
      continue;
    }
    let category = isProject ? projectCategory : categoryBySlug.get(memberships.get(item.id)?.slug);
    if (!category && !isProject) {
      const byLabel = {
        "Boards & IoT": "development-boards",
        "Maker kits": "robotics-diy-learning-kits",
        Components: "semiconductors-prototyping-components",
        "Tools & lab": "hardware-instruments-tools",
      };
      category = categoryBySlug.get(byLabel[item.category]);
    }
    if (!category) throw new Error(`Could not assign a category to seeded product "${item.id}".`);
    const image = String(item.image || "").replace(/^photo:/, "").replace(/\s+/g, "");
    await Product.findOneAndUpdate(
      { slug: item.slug || item.id },
      {
        $setOnInsert: {
          name: item.name,
          slug: item.slug || item.id,
          description: item.description || "",
          images: image ? [image] : [],
          price: item.price,
          mrp: item.mrp ?? item.oldPrice ?? null,
          stock: item.inStock === false ? 0 : 10,
          category: category._id,
          brand: item.brand || "",
          type: isProject ? "project" : "product",
          level: item.level || "",
          included: item.included || [],
          featured: Boolean(item.featured),
          status: "published",
          rating: Number(item.rating) || 0,
          reviews: Number(item.reviews) || 0,
          isDemo: true,
          badge: item.badge || "",
        },
      },
      { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
    );
  }

  const passwordHash = await bcrypt.hash(adminPassword, 12);
  await Admin.findOneAndUpdate(
    { email: adminEmail },
    { $set: { passwordHash }, $setOnInsert: { email: adminEmail } },
    { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
  );
  if (adminEmail !== "aapka-email@example.com") {
    await Admin.deleteOne({ email: "aapka-email@example.com" });
  }
  console.log(`Seed complete: ${categoryBySlug.size} categories, ${flatProducts.length - skippedRedirectedProjects} catalog products, ${skippedRedirectedProjects} redirected projects skipped, admin ${adminEmail}.`);
} finally {
  await mongoose.disconnect();
}
