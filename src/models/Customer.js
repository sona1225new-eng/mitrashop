import mongoose from "mongoose";

const customerSchema = new mongoose.Schema({
  fullName: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  mobile: { type: String, default: "" },
  passwordHash: { type: String, default: "" },
}, { timestamps: true });

export default mongoose.models.Customer || mongoose.model("Customer", customerSchema);
