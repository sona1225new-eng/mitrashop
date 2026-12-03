import mongoose from "mongoose";
import { requireAdminApi } from "../../../../../../src/lib/adminAuth.js";
import { connectToDatabase } from "../../../../../../src/lib/db.js";
import { databaseError, readJson, validationError } from "../../../../../../src/lib/http.js";
import { stockAdjustmentSchema } from "../../../../../../src/lib/adminSchemas.js";
import Product from "../../../../../../src/models/Product.js";
import StockMovement from "../../../../../../src/models/StockMovement.js";

export async function PATCH(request, context) {
  const authError = await requireAdminApi();
  if (authError) return authError;
  const { data: body, error: bodyError } = await readJson(request);
  if (bodyError) return Response.json({ error: bodyError }, { status: 400 });
  const parsed = stockAdjustmentSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);
  try {
    await connectToDatabase();
    const { id } = await context.params;
    if (!mongoose.isValidObjectId(id)) return Response.json({ error: "Invalid product id." }, { status: 400 });
    const product = await Product.findById(id);
    if (!product) return Response.json({ error: "Product not found." }, { status: 404 });
    const previousStock = product.stock;
    if (parsed.data.quantity === previousStock) {
      return Response.json({ error: "Stock quantity is unchanged." }, { status: 409 });
    }
    product.stock = parsed.data.quantity;
    await product.save();
    await StockMovement.create({
      product: product._id,
      previousStock,
      newStock: parsed.data.quantity,
      adjustment: parsed.data.quantity - previousStock,
      reason: parsed.data.reason,
    });
    return Response.json({ item: product });
  } catch (error) {
    return databaseError(error);
  }
}
