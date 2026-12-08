import { requireAdminApi } from "../../../../src/lib/adminAuth.js";
import { connectToDatabase } from "../../../../src/lib/db.js";
import { databaseError } from "../../../../src/lib/http.js";
import Customer from "../../../../src/models/Customer.js";
import Order from "../../../../src/models/Order.js";

export async function GET(request) {
  const authError = await requireAdminApi();
  if (authError) return authError;
  try {
    await connectToDatabase();
    const params = new URL(request.url).searchParams;
    const query = params.get("search")?.trim();
    const page = Math.max(1, Math.floor(Number(params.get("page")) || 1));
    const limit = Math.min(50, Math.max(1, Math.floor(Number(params.get("limit")) || 10)));
    const sort = params.get("sort");
    const filter = query ? { $or: [
      { fullName: { $regex: query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" } },
      { email: { $regex: query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" } },
      { mobile: { $regex: query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" } },
    ] } : {};
    const sortOrders = {
      newest: { createdAt: -1, _id: -1 },
      most_orders: { ordersCount: -1, createdAt: -1, _id: -1 },
      highest_spend: { lifetimeSpend: -1, createdAt: -1, _id: -1 },
    };
    const sortOrder = Object.prototype.hasOwnProperty.call(sortOrders, sort) ? sortOrders[sort] : sortOrders.newest;
    const [result] = await Customer.aggregate([
      {
        $lookup: {
          from: Order.collection.name,
          let: { customerId: "$_id", customerEmail: "$email" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $or: [
                    { $eq: ["$user", "$$customerId"] },
                    { $eq: ["$customer.email", "$$customerEmail"] },
                  ],
                },
              },
            },
            {
              $group: {
                _id: null,
                ordersCount: { $sum: 1 },
                lifetimeSpend: {
                  $sum: {
                    $cond: [
                      { $ne: ["$status", "Cancelled"] },
                      { $ifNull: ["$total", 0] },
                      0,
                    ],
                  },
                },
              },
            },
          ],
          as: "orderStats",
        },
      },
      {
        $set: {
          ordersCount: { $ifNull: [{ $arrayElemAt: ["$orderStats.ordersCount", 0] }, 0] },
          lifetimeSpend: { $ifNull: [{ $arrayElemAt: ["$orderStats.lifetimeSpend", 0] }, 0] },
        },
      },
      {
        $facet: {
          topCustomers: [
            { $sort: { lifetimeSpend: -1, ordersCount: -1, createdAt: -1, _id: -1 } },
            { $limit: 10 },
            { $project: { _id: 1 } },
          ],
          items: [
            { $match: filter },
            { $sort: sortOrder },
            { $skip: (page - 1) * limit },
            { $limit: limit },
            { $project: { passwordHash: 0, orderStats: 0 } },
          ],
          total: [
            { $match: filter },
            { $count: "count" },
          ],
        },
      },
    ]);
    const topCustomerIds = new Set((result?.topCustomers || []).map((customer) => String(customer._id)));
    const items = (result?.items || []).map((customer) => ({
      ...customer,
      isTopCustomer: topCustomerIds.has(String(customer._id)),
    }));
    const total = result?.total?.[0]?.count || 0;
    return Response.json({
      items,
      total,
      page,
      pages: Math.max(1, Math.ceil(total / limit)),
    });
  } catch (error) {
    return databaseError(error);
  }
}
