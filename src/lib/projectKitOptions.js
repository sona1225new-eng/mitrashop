export function getProjectKitOptions(product) {
  const options = Array.isArray(product?.kitOptions) ? product.kitOptions : [];
  if (options.length) return options;
  if (!product) return [];
  return [{
    id: "standard",
    name: "Standard",
    description: "",
    price: Number(product.price) || 0,
    mrp: product.mrp ?? product.oldPrice ?? null,
    stock: Number.isFinite(product.stock) ? product.stock : null,
    sku: product.sku || "",
    includes: product.included || [],
    enabled: true,
    isDefault: true,
    recommended: false,
  }];
}

export function getDefaultProjectKitOption(product) {
  const options = getProjectKitOptions(product);
  return options.find((option) => option.isDefault && option.enabled)
    || options.find((option) => option.enabled)
    || options[0]
    || null;
}

export function getProjectFromPrice(product) {
  const prices = getProjectKitOptions(product)
    .filter((option) => option.enabled)
    .map((option) => Number(option.price))
    .filter(Number.isFinite);
  return prices.length ? Math.min(...prices) : Number(product?.price) || 0;
}

export function syncLegacyProjectFields(product) {
  if (product.type !== "project" || !product.kitOptions?.length) return product;
  const enabled = product.kitOptions.filter((option) => option.enabled);
  const cheapest = enabled.reduce((result, option) => !result || option.price < result.price ? option : result, null);
  const defaultOption = enabled.find((option) => option.isDefault) || enabled[0];
  return {
    ...product,
    price: cheapest.price,
    mrp: cheapest.mrp ?? null,
    stock: defaultOption.stock ?? 0,
    sku: defaultOption.sku || "",
    included: defaultOption.includes || [],
  };
}
