import test from "node:test";
import assert from "node:assert/strict";
import { categoryTree } from "../src/lib/storefrontCatalog.js";

test("parent category includes descendant products while a subcategory lists only its own", () => {
  const categories = [
    { _id: "root", name: "Components", slug: "components", parent: null, order: 0 },
    { _id: "child", name: "Sensors", slug: "sensors", parent: "root", order: 0 },
    { _id: "nested", name: "Color sensors", slug: "color-sensors", parent: "child", order: 0 },
  ];
  const products = [
    { slug: "sensor", category: "root", subcategory: "child" },
    { slug: "color-sensor", category: "root", subcategory: "nested" },
    { slug: "board", category: "root", subcategory: null },
  ];
  const [root] = categoryTree(categories, products);

  assert.deepEqual(root.productIds.sort(), ["board", "color-sensor", "sensor"]);
  assert.deepEqual(root.subcategories[0].productIds, ["sensor"]);
  assert.deepEqual(root.subcategories[0].subcategories[0].productIds, ["color-sensor"]);
});
