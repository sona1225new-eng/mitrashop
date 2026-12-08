import mongoose from "mongoose";

export const DEFAULT_NOTIFICATION_EVENTS = {
  order_placed: { inApp: true, email: true },
  order_status: { inApp: true, email: true },
  order_cancelled: { inApp: true, email: true },
  order_request: { inApp: true, email: true },
  refund: { inApp: true, email: true },
  low_stock: { inApp: true, email: true },
  new_customer: { inApp: true, email: true },
  contact_message: { inApp: true, email: true },
  broadcast: { inApp: true, email: false },
};

const notificationSettingsSchema = new mongoose.Schema({
  key: { type: String, default: "default", unique: true },
  adminNotifyEmail: { type: String, default: "", trim: true },
  events: { type: mongoose.Schema.Types.Mixed, default: () => ({ ...DEFAULT_NOTIFICATION_EVENTS }) },
  emailEnabledByType: { type: mongoose.Schema.Types.Mixed, default: () => ({}) },
}, { timestamps: true });

export default mongoose.models.NotificationSettings || mongoose.model("NotificationSettings", notificationSettingsSchema);
