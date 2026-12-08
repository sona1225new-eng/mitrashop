import { connectToDatabase } from "./db.js";
import { getEmailSettings, sendEmail } from "./email.js";
import { adminLowStockSummaryEmail } from "./emailTemplates.js";
import Product from "../models/Product.js";

export async function sendLowStockSummaryEmail() {
  await connectToDatabase();
  const settings = await getEmailSettings();
  if (!settings.adminNotifyEmail) {
    return { ok: false, status: 400, error: "Set ADMIN_NOTIFY_EMAIL before sending summary." };
  }

  const lowStockProducts = await Product.find({
    status: "published",
    type: "product",
    $expr: { $lte: ["$stock", { $ifNull: ["$lowStockThreshold", 5] }] },
  })
    .select("name slug stock lowStockThreshold")
    .sort({ stock: 1, name: 1 })
    .lean();

  if (!lowStockProducts.length) {
    return { ok: true, count: 0, message: "No low-stock products to report." };
  }

  const template = adminLowStockSummaryEmail(lowStockProducts);
  const result = await sendEmail({
    to: settings.adminNotifyEmail,
    ...template,
    type: "admin_low_stock_summary",
  });

  return {
    ok: result.ok,
    skipped: result.skipped || false,
    count: lowStockProducts.length,
    error: result.error || "",
    status: result.ok ? 200 : 502,
  };
}
