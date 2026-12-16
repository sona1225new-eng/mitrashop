import mongoose from "mongoose";

export const MEDIA_FOLDERS = ["Products", "Categories", "Blogs", "Projects", "Banners", "Other"];

const mediaSchema = new mongoose.Schema({
  url: { type: String, required: true, trim: true, maxlength: 2048 },
  publicId: { type: String, trim: true, default: "", maxlength: 512 },
  name: { type: String, trim: true, default: "Untitled image", maxlength: 240 },
  alt: { type: String, trim: true, default: "", maxlength: 300 },
  tags: { type: [String], default: [] },
  folder: { type: String, enum: MEDIA_FOLDERS, default: "Other" },
  size: { type: Number, default: 0, min: 0 },
  width: { type: Number, default: 0, min: 0 },
  height: { type: Number, default: 0, min: 0 },
  format: { type: String, trim: true, default: "", maxlength: 30 },
  uploadedBy: { type: String, trim: true, default: "", maxlength: 254 },
}, { timestamps: true });

mediaSchema.index({ createdAt: -1 });
mediaSchema.index({ folder: 1, createdAt: -1 });
mediaSchema.index({ publicId: 1 }, { partialFilterExpression: { publicId: { $type: "string", $gt: "" } } });

export default mongoose.models.Media || mongoose.model("Media", mediaSchema);
