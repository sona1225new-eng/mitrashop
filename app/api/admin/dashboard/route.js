import { requireAdminApi } from "../../../../src/lib/adminAuth.js";
import { connectToDatabase } from "../../../../src/lib/db.js";
import Customer from "../../../../src/models/Customer.js";
import Order from "../../../../src/models/Order.js";
import Product from "../../../../src/models/Product.js";
import { databaseError } from "../../../../src/lib/http.js";

export async function GET() {
  const authError = await requireAdminApi();
  if (authError) return authError;
  try {
    await connectToDatabase();
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const [todayOrders, revenueResult, pendingOrders, lowStock, newCustomers, latestOrders] = await Promise.all([
      Order.countDocuments({ createdAt: { $gte: today } }),
      Order.aggregate([{ $match: { status: { $ne: "Cancelled" } } }, { $group: { _id: null, total: { $sum: "$total" } } }]),
      Order.countDocuments({ status: { $nin: ["Delivered", "Cancelled"] } }),
      Product.countDocuments({ stock: { $lt: 5 }, status: "published" }),
      Customer.countDocuments({ createdAt: { $gte: today } }),
      Order.find().sort({ createdAt: -1 }).limit(5).lean(),
    ]);
    return Response.json({
      todayOrders,
      revenue: revenueResult[0]?.total || 0,
      pendingOrders,
      lowStock,
      newCustomers,
      latestOrders,
    });
  } catch (error) {
    return databaseError(error);
  }
}
