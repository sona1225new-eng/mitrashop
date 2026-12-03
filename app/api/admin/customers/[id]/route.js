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
    const orders = await Order.find({ $or: [{ user: id }, { "customer.email": customer.email }] })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    const eligible = orders.filter((order) => order.status !== "Cancelled");
    return Response.json({
      item: {
        ...customer,
        orderCount: orders.length,
        lifetimeSpend: eligible.reduce((sum, order) => sum + Number(order.total || 0), 0),
        recentOrders: orders,
      },
    });
  } catch (error) {
    return databaseError(error);
  }
}
