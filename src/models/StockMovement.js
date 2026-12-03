import mongoose from "mongoose";

const stockMovementSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
  previousStock: { type: Number, required: true, min: 0 },
  newStock: { type: Number, required: true, min: 0 },
  adjustment: { type: Number, required: true },
  reason: { type: String, required: true, trim: true, maxlength: 300 },
}, { timestamps: true });

stockMovementSchema.index({ product: 1, createdAt: -1 });

export default mongoose.models.StockMovement || mongoose.model("StockMovement", stockMovementSchema);
