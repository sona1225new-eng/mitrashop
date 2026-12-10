import mongoose from "mongoose";

const productViewSchema = new mongoose.Schema({
  productId: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
  visitorHash: { type: String, required: true },
  day: { type: String, required: true },
  expiresAt: { type: Date, required: true },
}, { timestamps: true });

productViewSchema.index({ productId: 1, visitorHash: 1, day: 1 }, { unique: true });
productViewSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.models.ProductView || mongoose.model("ProductView", productViewSchema);
