import mongoose from "mongoose";

const recaptchaCheckSchema = new mongoose.Schema({
  form: { type: String, required: true, index: true },
  score: { type: Number, min: 0, max: 1, default: null },
  success: { type: Boolean, required: true },
  skipped: { type: Boolean, default: false },
  errorCodes: { type: [String], default: [] },
  hostname: { type: String, default: "" },
  reason: { type: String, required: true },
}, {
  timestamps: { createdAt: true, updatedAt: false },
});

recaptchaCheckSchema.index({ createdAt: 1 }, { expireAfterSeconds: 7 * 24 * 60 * 60 });

export default mongoose.models.RecaptchaCheck
  || mongoose.model("RecaptchaCheck", recaptchaCheckSchema);
