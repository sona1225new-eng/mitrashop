import test from "node:test";
import assert from "node:assert/strict";
import { categorySchema, productSchema } from "../src/lib/adminSchemas.js";
import { getCategoryDepth, getCategoryRoot, resolveProductFormCategories } from "../src/lib/productTaxonomy.js";
import { formatSpecifications, normalizeSpecifications, parseSpecifications } from "../src/lib/productSpecifications.js";

const categories = [
  { _id: "root", name: "Components" },
  { _id: "child", name: "Sensors", parent: "root" },
  { _id: "nested", name: "Color sensors", parent: "child" },
  { _id: "other", name: "Boards" },
];

test("category helpers identify root, nested depth, and migrate a legacy form selection", () => {
  assert.equal(getCategoryRoot(categories[2], categories), categories[0]);
  assert.equal(getCategoryDepth(categories[2], categories), 2);
  assert.deepEqual(resolveProductFormCategories({ category: categories[2] }, categories), {
    category: "root",
    subcategory: "nested",
  });
  assert.deepEqual(resolveProductFormCategories({ category: categories[0], subcategory: categories[1] }, categories), {
    category: "root",
    subcategory: "child",
  });
});

test("drafts may omit category and subcategory while published products require a parent category", () => {
  assert.equal(productSchema.safeParse({ name: "Test item", status: "draft" }).success, true);
  assert.equal(productSchema.safeParse({
    name: "Test item",
    status: "published",
    price: 10,
    stock: 1,
  }).success, false);
  assert.equal(productSchema.safeParse({
    name: "Test item",
    status: "draft",
    subcategory: "child",
  }).success, false);
});

test("category type requires a parent only for subcategories", () => {
  assert.equal(categorySchema.safeParse({ name: "Components", categoryType: "main", parent: null }).success, true);
  assert.equal(categorySchema.safeParse({ name: "Sensors", categoryType: "subcategory", parent: "root" }).success, true);
  assert.equal(categorySchema.safeParse({ name: "Sensors", categoryType: "subcategory", parent: null }).success, false);
  assert.equal(categorySchema.safeParse({ name: "Components", categoryType: "main", parent: "root" }).success, false);
});

test("specification text is trimmed, empty lines are removed, and plain entries stay plain", () => {
  const value = normalizeSpecifications("  Operating Voltage (Logic Level): 5V  \r\n\r\nInterface: I2C  ");
  assert.equal(value, "Operating Voltage (Logic Level): 5V\nInterface: I2C");
  assert.deepEqual(parseSpecifications(value), [
    { text: "Operating Voltage (Logic Level): 5V", label: "Operating Voltage (Logic Level)", value: "5V" },
    { text: "Interface: I2C", label: "Interface", value: "I2C" },
  ]);
  assert.deepEqual(parseSpecifications("Plain text specification")[0], {
    text: "Plain text specification",
    label: "",
    value: "",
  });
  assert.equal(formatSpecifications([{ label: "Voltage", value: "5V" }]), "Voltage: 5V");
});
