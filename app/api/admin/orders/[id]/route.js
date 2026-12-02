import { requireAdminApi } from "../../../../../src/lib/adminAuth.js";
import { connectToDatabase } from "../../../../../src/lib/db.js";
import { orderStatusSchema } from "../../../../../src/lib/adminSchemas.js";
import { databaseError, readJson, validationError } from "../../../../../src/lib/http.js";
import Order from "../../../../../src/models/Order.js";

export async function GET(request, context) {
  const authError = await requireAdminApi();
  if (authError) return authError;
  try {
    await connectToDatabase();
    const { id } = await context.params;
    const item = await Order.findById(id).lean();
    return item ? Response.json({ item }) : Response.json({ error: "Order not found." }, { status: 404 });
  } catch (error) {
    return databaseError(error);
  }
}

export async function PATCH(request, context) {
  const authError = await requireAdminApi();
  if (authError) return authError;
  const { data: body, error: bodyError } = await readJson(request);
  if (bodyError) return Response.json({ error: bodyError }, { status: 400 });
  const parsed = orderStatusSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);
  try {
    await connectToDatabase();
    const { id } = await context.params;
    const order = await Order.findById(id);
    if (!order) return Response.json({ error: "Order not found." }, { status: 404 });
    if (order.status !== parsed.data.status) {
      order.status = parsed.data.status;
      order.statusHistory.push({ status: parsed.data.status, note: parsed.data.note });
      await order.save();
    }
    return Response.json({ item: order });
  } catch (error) {
    return databaseError(error);
  }
}
