import mongoose from "mongoose";

const categorySchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
  parent: { type: mongoose.Schema.Types.ObjectId, ref: "Category", default: null },
  image: { type: String, default: "" },
  description: { type: String, default: "" },
  metaTitle: { type: String, default: "", trim: true, maxlength: 60 },
  metaDescription: { type: String, default: "", trim: true, maxlength: 160 },
  aliases: { type: [String], default: [] },
  order: { type: Number, default: 0 },
  active: { type: Boolean, default: true },
  status: { type: String, enum: ["draft", "published"], default: "published" },
  isDemo: { type: Boolean, default: false },
}, { timestamps: true });

export default mongoose.models.Category || mongoose.model("Category", categorySchema);
