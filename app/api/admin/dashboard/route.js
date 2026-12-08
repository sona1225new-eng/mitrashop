import { requireAdminApi } from "../../../../src/lib/adminAuth.js";
import { connectToDatabase } from "../../../../src/lib/db.js";
import Customer from "../../../../src/models/Customer.js";
import Order from "../../../../src/models/Order.js";
import Product from "../../../../src/models/Product.js";
import { databaseError } from "../../../../src/lib/http.js";

export async function GET(request) {
  const authError = await requireAdminApi();
  if (authError) return authError;
  try {
    await connectToDatabase();
    const query = new URL(request.url).searchParams;
    const period = ["7d", "30d", "90d", "all"].includes(query.get("period"))
      ? query.get("period")
      : "30d";
    const now = new Date();
    const start = period === "all"
      ? null
      : new Date(now.getTime() - (Number(period.replace("d", "")) - 1) * 24 * 60 * 60 * 1000);
    if (start) start.setUTCHours(0, 0, 0, 0);
    const dateFilter = start ? { createdAt: { $gte: start, $lte: now } } : {};
    const eligibleFilter = { ...dateFilter, status: { $ne: "Cancelled" } };
    const lowStockFilter = {
      status: "published",
      type: "product",
      stock: { $gt: 0 },
      $expr: { $lte: ["$stock", { $ifNull: ["$lowStockThreshold", 5] }] },
    };
    const [revenueResult, orderCount, pendingOrders, lowStock, outOfStock, newCustomers, salesSeries, statusBreakdown, topProducts, lowStockItems, latestOrders] = await Promise.all([
      Order.aggregate([{ $match: eligibleFilter }, { $group: { _id: null, gross: { $sum: "$total" }, count: { $sum: 1 } } }]),
      Order.countDocuments(dateFilter),
      Order.countDocuments({ ...(start ? { createdAt: { $gte: start, $lte: now } } : {}), status: { $nin: ["Delivered", "Cancelled"] } }),
      Product.countDocuments(lowStockFilter),
      Product.countDocuments({ stock: 0, status: "published", type: "product" }),
      Customer.countDocuments(start ? { createdAt: { $gte: start, $lte: now } } : {}),
      Order.aggregate([
        { $match: eligibleFilter },
        { $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: "UTC" } },
          revenue: { $sum: "$total" },
          orders: { $sum: 1 },
        } },
        { $sort: { _id: 1 } },
      ]),
      Order.aggregate([
        { $match: dateFilter },
        { $group: { _id: "$status", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
      Order.aggregate([
        { $match: eligibleFilter },
        { $unwind: "$items" },
        { $group: { _id: "$items.name", quantity: { $sum: "$items.quantity" }, revenue: { $sum: "$items.total" } } },
        { $sort: { quantity: -1, revenue: -1 } },
        { $limit: 5 },
      ]),
      Product.find(lowStockFilter)
        .select("name slug stock lowStockThreshold status")
        .sort({ stock: 1, name: 1 })
        .limit(8)
        .lean(),
      Order.find(dateFilter).sort({ createdAt: -1 }).limit(5).lean(),
    ]);
    const revenue = revenueResult[0]?.gross || 0;
    const eligibleOrders = revenueResult[0]?.count || 0;
    return Response.json({
      period,
      from: start?.toISOString() || null,
      to: now.toISOString(),
      grossRevenue: revenue,
      orderCount,
      averageOrderValue: eligibleOrders ? Math.round(revenue / eligibleOrders) : 0,
      pendingOrders,
      lowStock,
      outOfStock,
      newCustomers,
      salesSeries,
      statusBreakdown,
      topProducts,
      lowStockItems,
      latestOrders,
    });
  } catch (error) {
    return databaseError(error);
  }
}
