import assert from "node:assert/strict";
import test from "node:test";
import { productSchema } from "../src/lib/adminSchemas.js";
import { getLowStockAlertTransition } from "../src/lib/stockAlerts.js";

const product = (overrides = {}) => ({
  name: "Sensor",
  slug: "sensor",
  stock: 10,
  type: "product",
  ...overrides,
});

test("product schema defaults low-stock threshold to five and allows zero", () => {
  const common = {
    name: "Sensor",
    slug: "sensor",
    price: 10,
    stock: 3,
    category: "category-id",
    type: "product",
    status: "draft",
  };
  assert.equal(productSchema.parse(common).lowStockThreshold, 5);
  assert.equal(productSchema.parse({ ...common, lowStockThreshold: 0 }).lowStockThreshold, 0);
  assert.equal(productSchema.safeParse({ ...common, lowStockThreshold: 10001 }).success, false);
});

test("alerts when a purchase reaches the configured threshold", () => {
  assert.deepEqual(
    getLowStockAlertTransition(product({ stock: 8, lowStockThreshold: 5 }), 3),
    { name: "Sensor", slug: "sensor", stock: 5, lowStockThreshold: 5 },
  );
});

test("does not repeat low-stock alerts until stock crosses into low range again", () => {
  assert.equal(getLowStockAlertTransition(product({ stock: 4, lowStockThreshold: 5 }), 1), null);
});

test("alerts when a low-stock product becomes out of stock, and ignores project items", () => {
  assert.deepEqual(
    getLowStockAlertTransition(product({ stock: 1, lowStockThreshold: 5 }), 1),
    { name: "Sensor", slug: "sensor", stock: 0, lowStockThreshold: 5 },
  );
  assert.equal(getLowStockAlertTransition(product({ type: "project" }), 6), null);
});

test("kit option alerts identify both the project and selected option", () => {
  assert.deepEqual(
    getLowStockAlertTransition(product({ type: "project", name: "Smart home", stock: 6, kitOptionName: "Basic kit" }), 1),
    { name: "Smart home", slug: "sensor", stock: 5, lowStockThreshold: 5, kitOptionName: "Basic kit", type: "project" },
  );
});
