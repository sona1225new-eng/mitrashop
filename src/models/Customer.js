import mongoose from "mongoose";

const addressSchema = new mongoose.Schema({
  label: { type: String, enum: ["Home", "Work", "Other"], default: "Home" },
  fullName: { type: String, required: true, trim: true },
  email: { type: String, default: "" },
  mobile: { type: String, required: true },
  address: { type: String, required: true },
  landmark: { type: String, default: "" },
  city: { type: String, required: true },
  state: { type: String, required: true },
  pincode: { type: String, required: true },
  lat: { type: Number, default: null },
  lng: { type: Number, default: null },
  isDefault: { type: Boolean, default: false },
});

const customerSchema = new mongoose.Schema({
  fullName: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  mobile: { type: String, default: "" },
  passwordHash: { type: String, default: "" },
  googleId: { type: String, trim: true, default: undefined },
  profilePhotoUrl: { type: String, default: "" },
  addresses: { type: [addressSchema], default: [] },
  isDemo: { type: Boolean, default: false },
}, { timestamps: true });

customerSchema.index({ googleId: 1 }, { unique: true, sparse: true });

export default mongoose.models.Customer || mongoose.model("Customer", customerSchema);
