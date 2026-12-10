import mongoose from "mongoose";

const productSlugRedirectSchema = new mongoose.Schema({
  oldSlug: { type: String, required: true, unique: true, lowercase: true, trim: true },
  productId: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
}, { timestamps: true });

export default mongoose.models.ProductSlugRedirect
  || mongoose.model("ProductSlugRedirect", productSlugRedirectSchema);
