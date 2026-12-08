import mongoose from "mongoose";
import { SEO_PAGE_PATHS } from "../lib/seoDefaults.js";

const pageSchema = new mongoose.Schema({
  path: { type: String, enum: SEO_PAGE_PATHS, required: true },
  label: { type: String, required: true, trim: true },
  metaTitle: { type: String, default: "", trim: true, maxlength: 60 },
  metaDescription: { type: String, default: "", trim: true, maxlength: 160 },
}, { _id: false });

const seoSettingsSchema = new mongoose.Schema({
  key: { type: String, enum: ["global"], default: "global", unique: true },
  siteTitle: { type: String, required: true, trim: true, maxlength: 120 },
  defaultDescription: { type: String, default: "", trim: true, maxlength: 320 },
  defaultShareImage: { type: String, default: "", trim: true, maxlength: 2048 },
  googleAnalyticsId: { type: String, default: "", trim: true, maxlength: 30 },
  googleSearchConsoleCode: { type: String, default: "", trim: true, maxlength: 256 },
  pages: { type: [pageSchema], default: [] },
}, { timestamps: true });

export default mongoose.models.SeoSettings || mongoose.model("SeoSettings", seoSettingsSchema);
