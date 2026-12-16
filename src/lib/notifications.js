import Notification from "../models/Notification.js";
import NotificationSettings, { DEFAULT_NOTIFICATION_EVENTS } from "../models/NotificationSettings.js";
import { getEmailSettings, sendEmail } from "./email.js";
import {
  adminNewOrderEmail,
  adminOrderRequestEmail,
  adminLowStockAlertEmail,
  orderCancelledEmail,
  orderPlacedEmail,
  orderRequestUpdateEmail,
  orderStatusEmail,
  welcomeEmail,
} from "./emailTemplates.js";
import { isNotificationChannelEnabled } from "./notificationSettings.js";

export const NOTIFICATION_EVENT_LABELS = [
  { key: "order_placed", label: "Order placed", audience: "Customer & Admin" },
  { key: "order_status", label: "Order status change", audience: "Customer" },
  { key: "order_cancelled", label: "Order cancelled", audience: "Customer & Admin" },
  { key: "order_request", label: "Return / exchange update", audience: "Customer & Admin" },
  { key: "refund", label: "Refund processed", audience: "Customer" },
  { key: "low_stock", label: "Low stock alert", audience: "Admin" },
  { key: "new_customer", label: "New customer signup", audience: "Admin" },
  { key: "contact_message", label: "New contact message", audience: "Admin" },
  { key: "broadcast", label: "Admin broadcast", audience: "Customer" },
];

export async function getNotificationSettings() {
  const doc = await NotificationSettings.findOne({ key: "default" }).lean();
  const mergedEvents = {};
  for (const [key, defaults] of Object.entries(DEFAULT_NOTIFICATION_EVENTS)) {
    mergedEvents[key] = {
      inApp: doc?.events?.[key]?.inApp ?? defaults.inApp,
      email: doc?.events?.[key]?.email ?? defaults.email,
    };
  }
  return {
    adminNotifyEmail: doc?.adminNotifyEmail || process.env.ADMIN_NOTIFY_EMAIL || "",
    events: mergedEvents,
  };
}

export async function createNotification({ userId = null, role, type, title, message, link = "" }) {
  try {
    const settings = await getNotificationSettings();
    if (!isNotificationChannelEnabled(settings.events, type, "inApp")) return null;
    return await Notification.create({
      userId: role === "customer" ? userId : null,
      role,
      type,
      title,
      message,
      link,
    });
  } catch (error) {
    console.error("Failed to create notification:", error);
    return null;
  }
}

async function getAdminNotifyEmail() {
  try {
    return (await getEmailSettings()).adminNotifyEmail;
  } catch (error) {
    console.error("Could not load admin email setting; using environment fallback:", error);
    return process.env.ADMIN_NOTIFY_EMAIL || "";
  }
}

export async function notifyOrderPlaced(order) {
  const adminEmail = await getAdminNotifyEmail();
  const customerTpl = orderPlacedEmail(order);
  const adminTpl = adminNewOrderEmail(order);

  await Promise.all([
    order.user
      ? createNotification({
          userId: order.user,
          role: "customer",
          type: "order_placed",
          title: `Order #${order.orderId} placed`,
          message: `We received your order of ₹${Number(order.total || 0).toLocaleString("en-IN")}.`,
          link: "/account?tab=orders",
        })
      : null,
    createNotification({
      role: "admin",
      type: "order_placed",
      title: `New order #${order.orderId}`,
      message: `${order.customer?.fullName || "Customer"} placed an order of ₹${Number(order.total || 0).toLocaleString("en-IN")}.`,
      link: "/admin/orders",
    }),
    order.customer?.email
      ? sendEmail({ to: order.customer.email, ...customerTpl, type: "order_placed" })
      : null,
    adminEmail
      ? sendEmail({ to: adminEmail, ...adminTpl, type: "admin_new_order" })
      : null,
  ]);
}

export async function notifyOrderStatusChange(order, nextStatus, note = "") {
  const isCancelled = nextStatus === "Cancelled";
  const tpl = isCancelled ? orderCancelledEmail(order, note) : orderStatusEmail(order, nextStatus, note);

  await Promise.all([
    order?.user
      ? createNotification({
          userId: order.user,
          role: "customer",
          type: isCancelled ? "order_cancelled" : "order_status",
          title: isCancelled ? `Order #${order.orderId} cancelled` : `Order #${order.orderId} is ${nextStatus}`,
          message: note
            ? `Status updated to ${nextStatus}: ${note}`
            : `Your order status is now ${nextStatus}.`,
          link: "/account?tab=orders",
        })
      : null,
    order?.customer?.email
      ? sendEmail({
          to: order.customer.email,
          ...tpl,
          type: isCancelled ? "order_cancelled" : "order_status",
        })
      : null,
  ]);
}

export async function notifyCustomerOrderRequest(order, orderRequest) {
  const isCancel = orderRequest.type === "cancel";
  const typeLabel = orderRequest.type === "return" ? "Return" : orderRequest.type === "exchange" ? "Exchange" : "Cancellation";
  const adminEmail = await getAdminNotifyEmail();
  const customerTpl = orderRequestUpdateEmail(order, orderRequest);
  const adminTpl = adminOrderRequestEmail(order, orderRequest);

  await Promise.all([
    order.user
      ? createNotification({
          userId: order.user,
          role: "customer",
          type: isCancel ? "order_cancelled" : "order_request",
          title: `${typeLabel} request for #${order.orderId}`,
          message: `Status: ${orderRequest.status} (${orderRequest.reason}).`,
          link: "/account?tab=orders",
        })
      : null,
    createNotification({
      role: "admin",
      type: isCancel ? "order_cancelled" : "order_request",
      title: `${typeLabel} request on #${order.orderId}`,
      message: `${order.customer?.fullName || "Customer"} submitted a ${orderRequest.type} request: ${orderRequest.reason}.`,
      link: "/admin/orders",
    }),
    order.customer?.email
      ? sendEmail({
          to: order.customer.email,
          ...customerTpl,
          type: isCancel ? "order_cancelled" : "order_request",
        })
      : null,
    adminEmail
      ? sendEmail({
          to: adminEmail,
          ...adminTpl,
          type: isCancel ? "admin_cancel_request" : "admin_order_request",
        })
      : null,
  ]);
}

export async function notifyAdminOrderRequestUpdate(order, orderRequest) {
  const isRefund = orderRequest.status === "Refunded";
  const typeLabel = orderRequest.type === "return" ? "Return" : "Exchange";
  const tpl = orderRequestUpdateEmail(order, orderRequest);

  await Promise.all([
    order?.user
      ? createNotification({
          userId: order.user,
          role: "customer",
          type: isRefund ? "refund" : "order_request",
          title: isRefund ? `Refund processed for #${order.orderId}` : `${typeLabel} update for #${order.orderId}`,
          message: `Your ${orderRequest.type} request is now "${orderRequest.status}".`,
          link: "/account?tab=orders",
        })
      : null,
    order?.customer?.email
      ? sendEmail({ to: order.customer.email, ...tpl, type: isRefund ? "refund" : "order_request" })
      : null,
  ]);
}

export async function notifyAdminLowStock(product) {
  const threshold = Number.isFinite(product.lowStockThreshold) ? product.lowStockThreshold : 5;
  const isOutOfStock = product.stock === 0;
  const adminEmail = await getAdminNotifyEmail();
  const template = adminLowStockAlertEmail({ ...product, lowStockThreshold: threshold });

  await Promise.all([
    createNotification({
      role: "admin",
      type: "low_stock",
      title: isOutOfStock ? `Out of stock: ${product.name}${product.kitOptionName ? ` — ${product.kitOptionName}` : ""}` : `Low stock: ${product.name}${product.kitOptionName ? ` — ${product.kitOptionName}` : ""}`,
      message: `${product.name}${product.kitOptionName ? ` (${product.kitOptionName})` : ""} has ${product.stock} unit(s) remaining (threshold ${threshold}).`,
      link: product.kitOptionName
        ? "/admin/projects"
        : `/admin/inventory?stock=${isOutOfStock ? "out" : "low"}`,
    }),
    adminEmail
      ? sendEmail({ to: adminEmail, ...template, type: "admin_low_stock_alert" })
      : null,
  ]);
}

export async function notifyWelcomeCustomer(customer) {
  const tpl = welcomeEmail(customer);
  await Promise.all([
    createNotification({
      role: "admin",
      type: "new_customer",
      title: `New customer: ${customer.fullName}`,
      message: `${customer.fullName} (${customer.email}) created an account.`,
      link: "/admin/customers",
    }),
    customer.email
      ? sendEmail({ to: customer.email, ...tpl, type: "welcome" })
      : null,
  ]);
}
