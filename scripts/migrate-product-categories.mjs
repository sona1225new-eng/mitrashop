import mongoose from "mongoose";
import { getCategoryRoot } from "../src/lib/productTaxonomy.js";
import { connectToDatabase } from "../src/lib/db.js";
import Category from "../src/models/Category.js";
import Product from "../src/models/Product.js";

const applyChanges = process.argv.includes("--apply");

try {
  await connectToDatabase();
  const [categories, products] = await Promise.all([
    Category.find().select("_id name slug parent").lean(),
    Product.find({ category: { $ne: null } }).select("_id category subcategory").lean(),
  ]);
  const nonRootCategories = categories.filter((category) => category.parent);
  const categoryIds = new Set(nonRootCategories.map((category) => String(category._id)));
  const legacyProducts = products.filter((product) => categoryIds.has(String(product.category)));
  let migrated = 0;

  for (const product of legacyProducts) {
    const legacyCategory = categories.find((category) => String(category._id) === String(product.category));
    const parentCategory = getCategoryRoot(legacyCategory, categories);
    if (!parentCategory || String(parentCategory._id) === String(legacyCategory._id)) {
      throw new Error(`Could not resolve a parent category for product ${product._id}.`);
    }

    if (!applyChanges) {
      console.log(JSON.stringify({
        id: String(product._id),
        oldCategory: legacyCategory.name,
        category: parentCategory.name,
        subcategory: legacyCategory.name,
      }));
      continue;
    }

    const result = await Product.updateOne(
      { _id: product._id, category: legacyCategory._id },
      { $set: { category: parentCategory._id, subcategory: legacyCategory._id } },
      { runValidators: true },
    );
    if (!result.matchedCount) {
      throw new Error(`Product ${product._id} changed before its category could be migrated.`);
    }
    migrated += result.modifiedCount;
  }

  console.log(applyChanges
    ? `Migrated ${migrated} product/project category assignment(s).`
    : `Dry run only: ${legacyProducts.length} product/project assignment(s) would be migrated. Re-run with --apply to write changes.`);
} finally {
  await mongoose.disconnect();
}
