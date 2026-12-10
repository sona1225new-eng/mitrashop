import mongoose from "mongoose";

const integrationSettingsSchema = new mongoose.Schema({
  key: { type: String, default: "global", unique: true },
  providers: { type: mongoose.Schema.Types.Mixed, default: () => ({}) },
}, { timestamps: true });

export default mongoose.models.IntegrationSettings
  || mongoose.model("IntegrationSettings", integrationSettingsSchema);
