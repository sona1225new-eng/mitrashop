import test from "node:test";
import assert from "node:assert/strict";
import { createAdminProductFilter, createAdminProductSort } from "../src/lib/adminProductFilters.js";

test("shares escaped list filters for filtered product exports", () => {
  const query = new URLSearchParams("search=kit%2B1&category=category-id&subcategory=subcategory-id&status=published&stock=low");
  assert.deepEqual(createAdminProductFilter(query, { type: "product" }), {
    type: "product",
    status: "published",
    category: "category-id",
    subcategory: "subcategory-id",
    stock: { $gt: 0 },
    $expr: { $lte: ["$stock", { $ifNull: ["$lowStockThreshold", 5] }] },
    $or: [
      { name: { $regex: "kit\\+1", $options: "i" } },
      { slug: { $regex: "kit\\+1", $options: "i" } },
      { brand: { $regex: "kit\\+1", $options: "i" } },
    ],
  });
});

test("all-products export scope intentionally ignores list filters", () => {
  const query = new URLSearchParams("search=kit&category=category-id&status=draft");
  assert.deepEqual(createAdminProductFilter(query, { type: "product", includeFilters: false }), { type: "product" });
});

test("Most viewed sorting is limited to the admin Products list", () => {
  assert.deepEqual(createAdminProductSort(new URLSearchParams("type=product&sort=most_viewed")), {
    views: -1,
    updatedAt: -1,
  });
  assert.deepEqual(createAdminProductSort(new URLSearchParams("type=project&sort=most_viewed")), {
    updatedAt: -1,
  });
});
