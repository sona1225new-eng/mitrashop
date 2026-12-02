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
    if (query.get("status")) filter.status = query.get("status");
    if (query.get("from") || query.get("to")) {
      filter.createdAt = {};
      if (query.get("from")) filter.createdAt.$gte = new Date(query.get("from"));
      if (query.get("to")) {
        const to = new Date(query.get("to"));
        to.setHours(23, 59, 59, 999);
        filter.createdAt.$lte = to;
      }
    }
    const items = await Order.find(filter).sort({ createdAt: -1 }).limit(250).lean();
    return Response.json({ items });
  } catch (error) {
    return databaseError(error);
  }
}
