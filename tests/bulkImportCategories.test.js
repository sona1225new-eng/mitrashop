import test from "node:test";
import assert from "node:assert/strict";
import { resolveBulkImportCategory } from "../src/lib/bulkImportCategories.js";

const categories = [
  { _id: "65f000000000000000000001", name: "Components", slug: "components" },
  { _id: "65f000000000000000000002", name: "Miscellaneous", slug: "other" },
  { _id: "65f000000000000000000003", name: "Miscellaneous", slug: "other-parts" },
  { _id: "65f000000000000000000004", name: "Sensors", slug: "sensors", parent: "65f000000000000000000001" },
  { _id: "65f000000000000000000005", name: "Color sensors", slug: "color-sensors", parent: "65f000000000000000000004" },
];

test("resolves category IDs first, then slug and unique name fallbacks", () => {
  assert.equal(
    resolveBulkImportCategory({ categoryId: categories[0]._id, categoryName: "Other" }, categories).category,
    categories[0],
  );
  assert.equal(resolveBulkImportCategory({ categoryId: "components" }, categories).category, categories[0]);
  assert.equal(resolveBulkImportCategory({ categoryName: "Components" }, categories).category, categories[0]);
});

test("resolves separate categories and maps legacy subcategory-only references to their parent", () => {
  const resolved = resolveBulkImportCategory({
    categoryId: categories[0]._id,
    subcategoryId: categories[3]._id,
  }, categories);
  assert.equal(resolved.category, categories[0]);
  assert.equal(resolved.subcategory, categories[3]);

  const legacy = resolveBulkImportCategory({ category: "color-sensors" }, categories);
  assert.equal(legacy.category, categories[0]);
  assert.equal(legacy.subcategory, categories[4]);
});

test("reports missing IDs and rejects ambiguous category names", () => {
  assert.equal(
    resolveBulkImportCategory({ categoryId: "65f000000000000000000099" }, categories).error,
    "Category ID not found: 65f000000000000000000099.",
  );
  assert.match(resolveBulkImportCategory({ categoryName: "Miscellaneous" }, categories).error, /ambiguous/i);
  assert.match(resolveBulkImportCategory({ categoryId: "not-an-id" }, categories).error, /Category ID not found/i);
  assert.match(resolveBulkImportCategory({
    categoryId: categories[0]._id,
    subcategoryId: categories[2]._id,
  }, categories).error, /belong to the selected category/i);
});
