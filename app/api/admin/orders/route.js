import { requireAdminApi } from "../../../../src/lib/adminAuth.js";
import { connectToDatabase } from "../../../../src/lib/db.js";
import { databaseError } from "../../../../src/lib/http.js";
import Order from "../../../../src/models/Order.js";

export async function GET(request) {
  const authError = await requireAdminApi();
  if (authError) return authError;
  try {
    await connectToDatabase();
    const query = new URL(request.url).searchParams;
    const filter = {};
    const status = query.get("status");
    if (status) filter.status = status;
    const search = query.get("search")?.trim();
    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.$or = [
        { orderId: { $regex: escaped, $options: "i" } },
        { "customer.fullName": { $regex: escaped, $options: "i" } },
        { "customer.email": { $regex: escaped, $options: "i" } },
        { "customer.mobile": { $regex: escaped, $options: "i" } },
      ];
    }
    if (query.get("from") || query.get("to")) {
      filter.createdAt = {};
      if (query.get("from")) filter.createdAt.$gte = new Date(query.get("from"));
      if (query.get("to")) {
        const to = new Date(query.get("to"));
        to.setHours(23, 59, 59, 999);
        filter.createdAt.$lte = to;
      }
    }
    const page = Math.max(1, Number(query.get("page")) || 1);
    const limit = Math.min(50, Math.max(1, Number(query.get("limit")) || 10));
    const sortField = ["createdAt", "total", "orderId", "status"].includes(query.get("sort")) ? query.get("sort") : "createdAt";
    const sortDirection = query.get("direction") === "asc" ? 1 : -1;
    const [items, total] = await Promise.all([
      Order.find(filter).sort({ [sortField]: sortDirection }).skip((page - 1) * limit).limit(limit).lean(),
      Order.countDocuments(filter),
    ]);
    return Response.json({ items, total, page, pages: Math.max(1, Math.ceil(total / limit)) });
  } catch (error) {
    return databaseError(error);
  }
}
