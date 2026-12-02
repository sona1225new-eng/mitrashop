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
    const query = new URL(request.url).searchParams.get("search")?.trim();
    const filter = query ? { $or: [
      { fullName: { $regex: query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" } },
      { email: { $regex: query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" } },
      { mobile: { $regex: query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" } },
    ] } : {};
    const customers = await Customer.find(filter).select("-passwordHash").sort({ createdAt: -1 }).limit(300).lean();
    const counts = await Order.aggregate([
      { $group: { _id: "$customer.email", ordersCount: { $sum: 1 } } },
    ]);
    const countByEmail = new Map(counts.map((entry) => [entry._id, entry.ordersCount]));
    return Response.json({ items: customers.map((customer) => ({
      ...customer,
      ordersCount: countByEmail.get(customer.email) || 0,
    })) });
  } catch (error) {
    return databaseError(error);
  }
}
