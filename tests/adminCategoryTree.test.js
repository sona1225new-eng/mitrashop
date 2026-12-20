import test from "node:test";
import assert from "node:assert/strict";
import {
  buildAdminCategoryRows,
  canSetAdminCategoryParent,
  getAdminCategoryParentOptions,
} from "../src/lib/adminCategoryTree.js";

const categories = [
  { _id: "root-b", name: "Boards", order: 2, parent: null },
  { _id: "child-b", name: "Sensors", order: 1, parent: { _id: "root-a", name: "Components" } },
  { _id: "root-a", name: "Components", order: 1, parent: null },
  { _id: "child-a", name: "Adapters", order: 0, parent: "root-a" },
  { _id: "nested", name: "Nested", order: 0, parent: "child-a" },
];

test("category rows keep roots and children in explicit order", () => {
  assert.deepEqual(buildAdminCategoryRows(categories).map(({ _id, depth }) => [_id, depth]), [
    ["root-a", 0],
    ["child-a", 1],
    ["nested", 2],
    ["child-b", 1],
    ["root-b", 0],
  ]);
});

test("parent selection only allows a different top-level category and avoids creating another level", () => {
  assert.equal(canSetAdminCategoryParent(categories, "child-b", "root-b"), true);
  assert.equal(canSetAdminCategoryParent(categories, "child-b", "child-a"), false);
  assert.equal(canSetAdminCategoryParent(categories, "root-a", "root-b"), false);
  assert.equal(canSetAdminCategoryParent(categories, "child-b", "child-b"), false);
  assert.deepEqual(getAdminCategoryParentOptions(categories, null).map((category) => category._id), ["root-a", "root-b"]);
});
