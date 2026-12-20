function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function createAdminProductFilter(query, { type, includeFilters = true } = {}) {
  const filter = {};
  if (query.get("type")) filter.type = query.get("type");
  if (type) filter.type = type;
  if (!includeFilters) return filter;

  if (query.get("status")) filter.status = query.get("status");
  if (query.get("category")) filter.category = query.get("category");
  if (query.get("subcategory")) filter.subcategory = query.get("subcategory");
  if (query.get("stock") === "out") filter.stock = 0;
  if (query.get("stock") === "low") {
    filter.stock = { $gt: 0 };
    filter.$expr = { $lte: ["$stock", { $ifNull: ["$lowStockThreshold", 5] }] };
  }
  const search = query.get("search")?.trim();
  if (search) {
    const regex = { $regex: escapeRegExp(search), $options: "i" };
    filter.$or = [
      { name: regex },
      { slug: regex },
      { brand: regex },
    ];
  }
  return filter;
}

export function createAdminProductSort(query) {
  return query.get("sort") === "most_viewed" && query.get("type") === "product"
    ? { views: -1, updatedAt: -1 }
    : { updatedAt: -1 };
}
