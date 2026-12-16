function validStock(value) {
  if (value === undefined || value === null || value === "") return null;
  const stock = Number(value);
  return Number.isFinite(stock) ? Math.max(0, Math.floor(stock)) : null;
}

export function getProductStockLimit(product) {
  const stock = validStock(product?.stock) ?? validStock(product?.inventory);
  if (stock !== null) return stock;
  if (product?.inStock === false || product?.available === false || product?.availability === "out_of_stock") return 0;
  return null;
}

function mergeProduct(current, incoming) {
  return { ...current, ...incoming };
}

export function getCartProductKey(productId, kitOptionId = "") {
  return kitOptionId ? `${productId}::kit:${kitOptionId}` : productId;
}

function getItemKey(item) {
  return getCartProductKey(item?.product?.id, item?.product?.selectedKitOption?.id || item?.product?.kitOptionId || "");
}

function sameSnapshot(left, right) {
  const keys = new Set([...Object.keys(left || {}), ...Object.keys(right || {})]);
  return [...keys].every((key) => {
    const previous = left?.[key];
    const next = right?.[key];
    if (previous === next) return true;
    return previous !== null && next !== null
      && typeof previous === "object"
      && typeof next === "object"
      && JSON.stringify(previous) === JSON.stringify(next);
  });
}

export function normalizeCart(items) {
  if (!Array.isArray(items)) return [];
  const byProduct = new Map();
  for (const item of items) {
    if (!item?.product?.id || !Number.isInteger(item.quantity) || item.quantity <= 0) continue;
    const key = getItemKey(item);
    const existing = byProduct.get(key);
    byProduct.set(key, {
      product: existing ? mergeProduct(existing.product, item.product) : item.product,
      quantity: (existing?.quantity || 0) + item.quantity,
    });
  }
  return [...byProduct.values()].map(({ product, quantity }) => {
    const limit = getProductStockLimit(product);
    return { product, quantity: limit === null ? quantity : Math.min(quantity, limit) };
  }).filter((item) => item.quantity > 0);
}

export function getCartQuantity(items, productId, kitOptionId = "") {
  if (!kitOptionId) {
    return items.reduce((total, item) => item.product.id === productId ? total + item.quantity : total, 0);
  }
  const key = getCartProductKey(productId, kitOptionId);
  return items.find((item) => getItemKey(item) === key)?.quantity || 0;
}

export function addCartProduct(items, product, requestedQuantity = 1) {
  const requested = Number.isInteger(requestedQuantity) && requestedQuantity > 0 ? requestedQuantity : 1;
  const key = getItemKey({ product });
  const existing = items.find((item) => getItemKey(item) === key);
  const currentProduct = existing ? mergeProduct(existing.product, product) : product;
  const limit = getProductStockLimit(currentProduct);
  const currentQuantity = Math.min(existing?.quantity || 0, limit ?? Infinity);
  const available = limit === null ? Infinity : Math.max(0, limit - currentQuantity);
  const added = Math.min(requested, available);
  const quantity = currentQuantity + added;
  const nextItems = items.flatMap((item) => {
    if (getItemKey(item) !== key) return [item];
    return quantity > 0 ? [{ product: currentProduct, quantity }] : [];
  });
  if (!existing && quantity > 0) nextItems.push({ product: currentProduct, quantity });
  return {
    items: nextItems,
    added,
    limited: added < requested,
    available: Number.isFinite(available) ? available : null,
  };
}

export function setCartItemQuantity(items, productId, requestedQuantity, currentProduct, kitOptionId = "") {
  const key = getCartProductKey(productId, kitOptionId);
  const existing = items.find((item) => getItemKey(item) === key);
  if (!existing) return { items, quantity: 0, limited: false, available: null };
  const product = currentProduct ? mergeProduct(existing.product, currentProduct) : existing.product;
  const limit = getProductStockLimit(product);
  const requested = Number.isFinite(Number(requestedQuantity))
    ? Math.floor(Number(requestedQuantity))
    : existing.quantity;
  const available = limit === null ? null : Math.max(0, limit - existing.quantity);
  const quantity = limit === 0
    ? 0
    : Math.min(Math.max(1, requested), limit ?? Infinity);
  const limited = requested > quantity || (limit !== null && existing.quantity > limit);
  if (quantity === existing.quantity && sameSnapshot(existing.product, product)) {
    return { items, quantity, limited, available };
  }
  const nextItems = items.flatMap((item) => {
    if (getItemKey(item) !== key) return [item];
    return quantity > 0 ? [{ product, quantity }] : [];
  });
  return { items: nextItems, quantity, limited, available };
}
