import mongoose from "mongoose";

const articleSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
  type: { type: String, enum: ["blog", "tutorial"], required: true },
  excerpt: { type: String, default: "" },
  content: { type: String, default: "" },
  coverImage: { type: String, default: "" },
  metaTitle: { type: String, default: "", trim: true, maxlength: 60 },
  metaDescription: { type: String, default: "", trim: true, maxlength: 160 },
  focusKeyword: { type: String, default: "", trim: true, maxlength: 100 },
  shareImage: { type: String, default: "", trim: true, maxlength: 2048 },
  coverImageAlt: { type: String, default: "", trim: true, maxlength: 200 },
  author: { type: String, default: "" },
  status: { type: String, enum: ["draft", "published"], default: "draft" },
  isDemo: { type: Boolean, default: false },
}, { timestamps: true });

articleSchema.index({ status: 1, type: 1, createdAt: -1 });

export default mongoose.models.Article || mongoose.model("Article", articleSchema);
