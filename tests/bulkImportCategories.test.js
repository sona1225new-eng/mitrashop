import test from "node:test";
import assert from "node:assert/strict";
import { resolveBulkImportCategory } from "../src/lib/bulkImportCategories.js";

const categories = [
  { _id: "65f000000000000000000001", name: "Components", slug: "components" },
  { _id: "65f000000000000000000002", name: "Miscellaneous", slug: "other" },
  { _id: "65f000000000000000000003", name: "Miscellaneous", slug: "other-parts" },
];

test("resolves category IDs first, then slug and unique name fallbacks", () => {
  assert.equal(
    resolveBulkImportCategory({ categoryId: categories[0]._id, categoryName: "Other" }, categories).category,
    categories[0],
  );
  assert.equal(resolveBulkImportCategory({ categoryId: "components" }, categories).category, categories[0]);
  assert.equal(resolveBulkImportCategory({ categoryName: "Components" }, categories).category, categories[0]);
});

test("reports missing IDs and rejects ambiguous category names", () => {
  assert.equal(
    resolveBulkImportCategory({ categoryId: "65f000000000000000000099" }, categories).error,
    "Category ID not found: 65f000000000000000000099.",
  );
  assert.match(resolveBulkImportCategory({ categoryName: "Miscellaneous" }, categories).error, /ambiguous/i);
  assert.match(resolveBulkImportCategory({ categoryId: "not-an-id" }, categories).error, /Category ID not found/i);
});
