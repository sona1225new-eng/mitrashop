import mongoose from "mongoose";
import { requireAdminApi } from "../../../../../src/lib/adminAuth.js";
import { connectToDatabase } from "../../../../../src/lib/db.js";
import { databaseError } from "../../../../../src/lib/http.js";
import Customer from "../../../../../src/models/Customer.js";
import Order from "../../../../../src/models/Order.js";

export async function GET(request, context) {
  const authError = await requireAdminApi();
  if (authError) return authError;
  try {
    await connectToDatabase();
    const { id } = await context.params;
    if (!mongoose.isValidObjectId(id)) return Response.json({ error: "Invalid customer id." }, { status: 400 });
    const customer = await Customer.findById(id).select("-passwordHash").lean();
    if (!customer) return Response.json({ error: "Customer not found." }, { status: 404 });
    const params = new URL(request.url).searchParams;
    const page = Math.max(1, Math.floor(Number(params.get("page")) || 1));
    const limit = Math.min(50, Math.max(1, Math.floor(Number(params.get("limit")) || 10)));
    const orderFilter = {
      $or: [
        { user: customer._id },
        { "customer.email": customer.email },
      ],
    };
    const [orders, orderCount, spendResults] = await Promise.all([
      Order.find(orderFilter)
        .select("orderId status total createdAt")
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Order.countDocuments(orderFilter),
      Order.aggregate([
        { $match: { $or: [{ user: customer._id }, { "customer.email": customer.email }] } },
        {
          $group: {
            _id: null,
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
      ]),
    ]);
    return Response.json({
      item: {
        ...customer,
        ordersCount: orderCount,
        lifetimeSpend: spendResults[0]?.lifetimeSpend || 0,
        recentOrders: orders,
        ordersPage: page,
        ordersPages: Math.max(1, Math.ceil(orderCount / limit)),
      },
    });
  } catch (error) {
    return databaseError(error);
  }
}
