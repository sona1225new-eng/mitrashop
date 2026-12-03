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
    const page = Math.max(1, Number(params.get("page")) || 1);
    const limit = Math.min(50, Math.max(1, Number(params.get("limit")) || 10));
    const filter = query ? { $or: [
      { fullName: { $regex: query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" } },
      { email: { $regex: query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" } },
      { mobile: { $regex: query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" } },
    ] } : {};
    const [customers, total] = await Promise.all([
      Customer.find(filter).select("-passwordHash").sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      Customer.countDocuments(filter),
    ]);
    const emails = customers.map((customer) => customer.email);
    const counts = await Order.aggregate([
      { $match: { "customer.email": { $in: emails } } },
      { $group: { _id: "$customer.email", ordersCount: { $sum: 1 }, lifetimeSpend: { $sum: { $cond: [{ $ne: ["$status", "Cancelled"] }, "$total", 0] } } } },
    ]);
    const countByEmail = new Map(counts.map((entry) => [entry._id, entry.ordersCount]));
    const spendByEmail = new Map(counts.map((entry) => [entry._id, entry.lifetimeSpend]));
    return Response.json({
      items: customers.map((customer) => ({
        ...customer,
        ordersCount: countByEmail.get(customer.email) || 0,
        lifetimeSpend: spendByEmail.get(customer.email) || 0,
      })),
      total,
      page,
      pages: Math.max(1, Math.ceil(total / limit)),
    });
  } catch (error) {
    return databaseError(error);
  }
}
