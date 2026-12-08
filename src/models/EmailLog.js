import mongoose from "mongoose";

const emailLogSchema = new mongoose.Schema({
  to: { type: String, required: true, trim: true },
  subject: { type: String, required: true, trim: true },
  type: { type: String, required: true, trim: true },
  status: { type: String, enum: ["sent", "failed", "skipped"], required: true },
  providerId: { type: String, default: "" },
  error: { type: String, default: "" },
  html: { type: String, default: "" },
  resendable: { type: Boolean, default: false },
  lastAttemptAt: { type: Date, default: Date.now },
}, { timestamps: true });

emailLogSchema.index({ createdAt: -1 });
emailLogSchema.index({ status: 1, createdAt: -1 });
emailLogSchema.index({ type: 1, createdAt: -1 });
emailLogSchema.index({ lastAttemptAt: -1 });

export default mongoose.models.EmailLog || mongoose.model("EmailLog", emailLogSchema);
