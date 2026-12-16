import test from "node:test";
import assert from "node:assert/strict";
import { addCartProduct, getCartQuantity, getProductStockLimit, normalizeCart, setCartItemQuantity } from "../src/lib/cartStock.js";

const product = { id: "board", name: "Board", stock: 3, price: 100 };

test("cart normalization merges duplicate products and caps quantity at stock", () => {
  const cart = normalizeCart([
    { product, quantity: 2 },
    { product: { ...product, name: "Updated board" }, quantity: 4 },
  ]);
  assert.equal(cart.length, 1);
  assert.equal(cart[0].quantity, 3);
  assert.equal(cart[0].product.name, "Updated board");
});

test("additions merge into one line and only add the stock remaining", () => {
  const first = addCartProduct([], product, 2);
  const second = addCartProduct(first.items, product, 2);
  assert.equal(second.items.length, 1);
  assert.equal(second.items[0].quantity, 3);
  assert.equal(second.added, 1);
  assert.equal(second.limited, true);
  assert.equal(second.available, 1);
  assert.equal(getCartQuantity(second.items, product.id), 3);
});

test("different project kit options stay on separate lines while repeated options merge", () => {
  const guide = { ...product, id: "smart-home", selectedKitOption: { id: "guide", name: "Guide only" } };
  const kit = { ...product, id: "smart-home", selectedKitOption: { id: "kit", name: "Basic kit" } };
  const first = addCartProduct([], guide);
  const second = addCartProduct(first.items, kit);
  const third = addCartProduct(second.items, guide, 2);
  assert.equal(third.items.length, 2);
  assert.deepEqual(third.items.map((item) => [item.product.selectedKitOption.id, item.quantity]), [["guide", 3], ["kit", 1]]);
});

test("cart quantity updates are capped and remove products that reach zero stock", () => {
  const capped = setCartItemQuantity([{ product, quantity: 1 }], product.id, 5);
  assert.equal(capped.quantity, 3);
  assert.equal(capped.limited, true);
  assert.equal(capped.items[0].quantity, 3);

  const unavailable = setCartItemQuantity([{ product, quantity: 1 }], product.id, 2, { ...product, stock: 0 });
  assert.equal(unavailable.quantity, 0);
  assert.deepEqual(unavailable.items, []);
});

test("invalid negative stock is treated as unavailable instead of unlimited", () => {
  const outOfStock = { ...product, stock: -1, inStock: true };
  assert.equal(getProductStockLimit(outOfStock), 0);
  assert.deepEqual(normalizeCart([{ product: outOfStock, quantity: 1 }]), []);
});
