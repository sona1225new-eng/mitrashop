export function getLowStockAlertTransition(product, quantity) {
  if (product.type === "project") return null;

  const threshold = Number.isFinite(product.lowStockThreshold) ? product.lowStockThreshold : 5;
  const nextStock = product.stock - quantity;
  const crossedThreshold = product.stock > threshold && nextStock <= threshold;
  const becameOutOfStock = product.stock > 0 && nextStock === 0;

  if (!crossedThreshold && !becameOutOfStock) return null;
  return {
    name: product.name,
    slug: product.slug,
    stock: nextStock,
    lowStockThreshold: threshold,
  };
}
