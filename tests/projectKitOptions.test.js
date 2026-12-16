import test from "node:test";
import assert from "node:assert/strict";
import { getDefaultProjectKitOption, getProjectFromPrice, getProjectKitOptions } from "../src/lib/projectKitOptions.js";
import { productSchema } from "../src/lib/adminSchemas.js";

test("legacy projects receive a Standard option using their existing price and stock", () => {
  const project = { price: 499, mrp: 599, stock: 7, included: ["Board"] };
  assert.deepEqual(getProjectKitOptions(project), [{
    id: "standard",
    name: "Standard",
    description: "",
    price: 499,
    mrp: 599,
    stock: 7,
    sku: "",
    includes: ["Board"],
    enabled: true,
    isDefault: true,
    recommended: false,
  }]);
});

test("from price uses the least enabled option and defaults to an enabled option", () => {
  const project = {
    price: 900,
    kitOptions: [
      { id: "one", name: "Unavailable", price: 1, enabled: false },
      { id: "two", name: "Basic", price: 499, enabled: true },
      { id: "three", name: "Complete", price: 999, enabled: true, isDefault: true },
    ],
  };
  assert.equal(getProjectFromPrice(project), 499);
  assert.equal(getDefaultProjectKitOption(project).id, "three");
});

test("admin project validation accepts Unlimited stock but requires an enabled option", () => {
  const project = {
    name: "Smart home",
    slug: "smart-home",
    price: 499,
    stock: 0,
    category: "category-id",
    type: "project",
    status: "draft",
    kitOptions: [{ name: "Guide only", price: 499, stock: "Unlimited", isDefault: true, enabled: true }],
  };
  const parsed = productSchema.safeParse(project);
  assert.equal(parsed.success, true);
  assert.equal(parsed.data.kitOptions[0].stock, null);
  assert.equal(productSchema.safeParse({
    ...project,
    kitOptions: [{ ...project.kitOptions[0], enabled: false }],
  }).success, false);
});
