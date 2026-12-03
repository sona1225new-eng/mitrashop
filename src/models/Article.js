import mongoose from "mongoose";

const articleSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
  type: { type: String, enum: ["blog", "tutorial"], required: true },
  excerpt: { type: String, default: "" },
  content: { type: String, required: true },
  coverImage: { type: String, default: "" },
  author: { type: String, default: "" },
  status: { type: String, enum: ["draft", "published"], default: "draft" },
}, { timestamps: true });

articleSchema.index({ status: 1, type: 1, createdAt: -1 });

export default mongoose.models.Article || mongoose.model("Article", articleSchema);
