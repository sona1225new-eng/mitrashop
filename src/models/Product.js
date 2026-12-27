import mongoose from "mongoose";

const kitOptionSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  description: { type: String, default: "", trim: true, maxlength: 300 },
  price: { type: Number, required: true, min: 0 },
  mrp: { type: Number, default: null, min: 0 },
  stock: { type: Number, default: null, min: 0 },
  sku: { type: String, trim: true, default: "", maxlength: 100 },
  includes: { type: [String], default: [] },
  enabled: { type: Boolean, default: true },
  isDefault: { type: Boolean, default: false },
  recommended: { type: Boolean, default: false },
}, { _id: true });

const productSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  shortName: { type: String, trim: true, default: "", maxlength: 60 },
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
  description: { type: String, default: "" },
  images: { type: [String], default: [] },
  price: { type: Number, default: null, min: 0 },
  mrp: { type: Number, default: null, min: 0 },
  stock: { type: Number, default: 0, min: 0 },
  lowStockThreshold: { type: Number, default: 5, min: 0, max: 10000 },
  sku: { type: String, trim: true, default: "", maxlength: 100 },
  category: { type: mongoose.Schema.Types.ObjectId, ref: "Category", default: null },
  subcategory: { type: mongoose.Schema.Types.ObjectId, ref: "Category", default: null },
  brand: { type: String, default: "" },
  weight: { type: String, default: "", trim: true, maxlength: 80 },
  tags: { type: [String], default: [] },
  specifications: { type: mongoose.Schema.Types.Mixed, default: "" },
  metaTitle: { type: String, default: "", trim: true, maxlength: 60 },
  metaDescription: { type: String, default: "", trim: true, maxlength: 160 },
  focusKeyword: { type: String, default: "", trim: true, maxlength: 100 },
  shareImage: { type: String, default: "", trim: true, maxlength: 2048 },
  type: { type: String, enum: ["product", "project"], default: "product" },
  level: { type: String, default: "" },
  included: { type: [String], default: [] },
  kitOptions: { type: [kitOptionSchema], default: [] },
  featured: { type: Boolean, default: false },
  status: { type: String, enum: ["draft", "published"], default: "draft" },
  rating: { type: Number, default: 0, min: 0, max: 5 },
  reviews: { type: Number, default: 0, min: 0 },
  views: { type: Number, default: 0, min: 0 },
  badge: { type: String, default: "" },
  isDemo: { type: Boolean, default: false },
}, { timestamps: true });

productSchema.index({ name: "text", slug: "text", brand: "text" });
productSchema.index({ category: 1, status: 1, type: 1 });
productSchema.index({ type: 1, views: -1, updatedAt: -1 });
productSchema.index({ sku: 1 }, { partialFilterExpression: { sku: { $type: "string", $gt: "" } } });

export default mongoose.models.Product || mongoose.model("Product", productSchema);
