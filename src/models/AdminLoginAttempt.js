import mongoose from "mongoose";

const loginAttemptSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true },
  attempts: { type: Number, default: 0 },
  lockUntil: { type: Date, default: null },
  expiresAt: { type: Date, required: true, expires: 0 },
});

export default mongoose.models.AdminLoginAttempt || mongoose.model("AdminLoginAttempt", loginAttemptSchema);
