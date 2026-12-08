import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "Customer", default: null },
  role: { type: String, enum: ["customer", "admin"], required: true },
  type: { type: String, required: true, trim: true },
  title: { type: String, required: true, trim: true },
  message: { type: String, required: true, trim: true },
  link: { type: String, default: "", trim: true },
  isRead: { type: Boolean, default: false },
}, { timestamps: true });

notificationSchema.index({ role: 1, isRead: 1, createdAt: -1 });
notificationSchema.index({ userId: 1, role: 1, isRead: 1, createdAt: -1 });

export default mongoose.models.Notification || mongoose.model("Notification", notificationSchema);
