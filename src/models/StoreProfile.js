import mongoose from "mongoose";

const storeProfileSchema = new mongoose.Schema({
  key: { type: String, default: "global", unique: true },
  storeName: { type: String, required: true, trim: true, maxlength: 120 },
  contactEmail: { type: String, default: "", trim: true, maxlength: 254 },
  phone: { type: String, default: "", trim: true, maxlength: 40 },
  address: { type: String, default: "", trim: true, maxlength: 1000 },
  logo: { type: String, default: "", trim: true, maxlength: 2048 },
}, { timestamps: true });

export default mongoose.models.StoreProfile || mongoose.model("StoreProfile", storeProfileSchema);
