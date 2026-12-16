const esc = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const money = (value) => `₹${Number(value || 0).toLocaleString("en-IN")}`;
const siteUrl = () => (process.env.NEXT_PUBLIC_SITE_URL || "https://mitrashop-sigma.vercel.app").replace(/\/$/, "");

function renderEmailLayout({ title, subtitle = "", bodyHtml, ctaLabel = "", ctaHref = "" }) {
  const buttonHtml = ctaLabel && ctaHref
    ? `<div style="margin:24px 0 8px;">
         <a href="${esc(ctaHref)}" style="display:inline-block;background:#6526c7;color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;padding:12px 22px;border-radius:9px;">
           ${esc(ctaLabel)}
         </a>
       </div>`
    : "";

  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f8f6ff;font-family:'DM Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#211a31;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f8f6ff;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:580px;background:#ffffff;border:1px solid #e8e2f2;border-radius:14px;overflow:hidden;">
          <tr>
            <td style="background:#6526c7;padding:20px 24px;color:#ffffff;">
              <div style="font-size:11px;font-weight:800;letter-spacing:1.6px;opacity:.85;text-transform:uppercase;">Mitra Shop</div>
              <h1 style="margin:6px 0 0;font-size:20px;line-height:1.3;font-weight:800;color:#ffffff;">${esc(title)}</h1>
              ${subtitle ? `<p style="margin:6px 0 0;font-size:13px;color:#ede4ff;">${esc(subtitle)}</p>` : ""}
            </td>
          </tr>
          <tr>
            <td style="padding:24px;font-size:14px;line-height:1.6;color:#3b304d;">
              ${bodyHtml}
              ${buttonHtml}
            </td>
          </tr>
          <tr>
            <td style="padding:16px 24px;background:#faf8ff;border-top:1px solid #eee8f8;font-size:12px;color:#7a708c;">
              Mitra Shop · Tech for curious minds · <a href="${esc(siteUrl())}" style="color:#6526c7;text-decoration:none;">Visit store</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function welcomeEmail(customer) {
  return {
    subject: "Welcome to Mitra Shop!",
    html: renderEmailLayout({
      title: `Welcome, ${customer.fullName}!`,
      subtitle: "Your Mitra Shop maker account is ready",
      bodyHtml: `<p style="margin:0 0 12px;">Thanks for joining Mitra Shop. You can now track orders in real time, save delivery addresses, and explore development boards, sensors, and ready-made project kits.</p>`,
      ctaLabel: "Explore Mitra Shop",
      ctaHref: `${siteUrl()}/landing-page-two`,
    }),
  };
}

export function orderPlacedEmail(order) {
  const itemsRows = (order.items || [])
    .map((item) => `<tr><td style="padding:6px 0;border-bottom:1px solid #f0ecf7;">${esc(item.name)}${item.kitOptionName ? `<small style="display:block;color:#7a708c;">${esc(item.kitOptionName)}</small>` : ""} × ${item.quantity}</td><td align="right" style="padding:6px 0;border-bottom:1px solid #f0ecf7;font-weight:700;">${money(item.total)}</td></tr>`)
    .join("");
  return {
    subject: `Order #${order.orderId} confirmed — Mitra Shop`,
    html: renderEmailLayout({
      title: `Order #${order.orderId} Placed`,
      subtitle: `Total: ${money(order.total)}`,
      bodyHtml: `
        <p style="margin:0 0 14px;">Hi ${esc(order.customer?.fullName || "Maker")}, we have received your order and will notify you as it progresses.</p>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:13px;margin:12px 0;">
          ${itemsRows}
          <tr><td style="padding:10px 0 0;font-weight:800;">Total</td><td align="right" style="padding:10px 0 0;font-weight:800;color:#6526c7;">${money(order.total)}</td></tr>
        </table>
      `,
      ctaLabel: "Track Order",
      ctaHref: `${siteUrl()}/account?tab=orders`,
    }),
  };
}

export function orderStatusEmail(order, status, note = "") {
  return {
    subject: `Order #${order.orderId} is now ${status}`,
    html: renderEmailLayout({
      title: `Order #${order.orderId}: ${status}`,
      subtitle: "Fulfillment status update",
      bodyHtml: `
        <p style="margin:0 0 12px;">Hi ${esc(order.customer?.fullName || "Maker")}, your order <strong>#${esc(order.orderId)}</strong> status has been updated to <strong>${esc(status)}</strong>.</p>
        ${note ? `<p style="margin:0;padding:12px;background:#faf8ff;border:1px solid #e8e2f2;border-radius:8px;"><strong>Note:</strong> ${esc(note)}</p>` : ""}
      `,
      ctaLabel: "View Order Details",
      ctaHref: `${siteUrl()}/account?tab=orders`,
    }),
  };
}

export function orderCancelledEmail(order, reason = "") {
  return {
    subject: `Order #${order.orderId} cancelled — Mitra Shop`,
    html: renderEmailLayout({
      title: `Order #${order.orderId} Cancelled`,
      subtitle: "Order cancellation confirmation",
      bodyHtml: `
        <p style="margin:0 0 12px;">Hi ${esc(order.customer?.fullName || "Maker")}, your order <strong>#${esc(order.orderId)}</strong> has been cancelled.</p>
        ${reason ? `<p style="margin:0 0 12px;"><strong>Reason:</strong> ${esc(reason)}</p>` : ""}
        <p style="margin:0;color:#6b617d;">If you paid online, any eligible refund is processed within 5–7 business days.</p>
      `,
      ctaLabel: "View My Orders",
      ctaHref: `${siteUrl()}/account?tab=orders`,
    }),
  };
}

export function orderRequestUpdateEmail(order, orderRequest) {
  const typeLabel = orderRequest.type === "return" ? "Return" : orderRequest.type === "exchange" ? "Exchange" : "Cancellation";
  return {
    subject: `${typeLabel} update for Order #${order.orderId}: ${orderRequest.status}`,
    html: renderEmailLayout({
      title: `${typeLabel} Request: ${orderRequest.status}`,
      subtitle: `Order #${order.orderId}`,
      bodyHtml: `
        <p style="margin:0 0 12px;">Hi ${esc(order.customer?.fullName || "Maker")}, your ${esc(orderRequest.type)} request for order <strong>#${esc(order.orderId)}</strong> is now <strong>${esc(orderRequest.status)}</strong>.</p>
        <p style="margin:0;"><strong>Items:</strong> ${esc((orderRequest.items || []).map((i) => i.name).join(", "))}</p>
      `,
      ctaLabel: "View Request Status",
      ctaHref: `${siteUrl()}/account?tab=orders`,
    }),
  };
}

export function passwordResetEmail(customer, resetCode) {
  return {
    subject: "Mitra Shop Password Reset Code",
    html: renderEmailLayout({
      title: "Password Reset Request",
      subtitle: "Use this verification code to reset your password",
      bodyHtml: `
        <p style="margin:0 0 12px;">Hi ${esc(customer.fullName || "Maker")}, we received a request to reset your Mitra Shop password.</p>
        <div style="margin:16px 0;padding:14px;background:#f4efff;border:1px solid #d9cbed;border-radius:10px;text-align:center;font-size:22px;font-weight:800;letter-spacing:3px;color:#6526c7;">
          ${esc(resetCode)}
        </div>
        <p style="margin:0;font-size:12.5px;color:#6b617d;">This code expires in 15 minutes. If you didn&apos;t request this, you can safely ignore this email.</p>
      `,
      ctaLabel: "Reset Password",
      ctaHref: `${siteUrl()}/login`,
    }),
  };
}

export function adminNewOrderEmail(order) {
  const items = (order.items || []).map((item) => `${item.name}${item.kitOptionName ? ` — ${item.kitOptionName}` : ""} × ${item.quantity}`).join(", ");
  return {
    subject: `[Admin] New order #${order.orderId} (${money(order.total)})`,
    html: renderEmailLayout({
      title: `New Order #${order.orderId}`,
      subtitle: `${order.customer?.fullName || "Customer"} · ${money(order.total)}`,
      bodyHtml: `
        <p style="margin:0 0 8px;"><strong>Customer:</strong> ${esc(order.customer?.fullName)} (${esc(order.customer?.email)}, ${esc(order.customer?.mobile)})</p>
        <p style="margin:0 0 8px;"><strong>Payment:</strong> ${esc(order.payment?.label || order.payment?.method)}</p>
        <p style="margin:0;"><strong>Items:</strong> ${esc(items)}</p>
      `,
      ctaLabel: "Open Admin Orders",
      ctaHref: `${siteUrl()}/admin/orders`,
    }),
  };
}

export function adminOrderRequestEmail(order, orderRequest) {
  return {
    subject: `[Admin] ${orderRequest.type.toUpperCase()} request on #${order.orderId}`,
    html: renderEmailLayout({
      title: `Customer ${orderRequest.type} request`,
      subtitle: `Order #${order.orderId}`,
      bodyHtml: `
        <p style="margin:0 0 8px;"><strong>Customer:</strong> ${esc(order.customer?.fullName)} (${esc(order.customer?.email)})</p>
        <p style="margin:0 0 8px;"><strong>Reason:</strong> ${esc(orderRequest.reason)}</p>
        ${orderRequest.comment ? `<p style="margin:0;"><strong>Comment:</strong> ${esc(orderRequest.comment)}</p>` : ""}
      `,
      ctaLabel: "Review in Admin",
      ctaHref: `${siteUrl()}/admin/orders`,
    }),
  };
}

export function adminLowStockAlertEmail(product) {
  const isOutOfStock = product.stock === 0;
  return {
    subject: "[Admin] Inventory low-stock alert",
    html: renderEmailLayout({
      title: product.kitOptionName
        ? isOutOfStock ? "Kit Option Out of Stock" : "Kit Option Low Stock"
        : isOutOfStock ? "Product Out of Stock" : "Low Stock Alert",
      subtitle: product.kitOptionName ? `${product.name} — ${product.kitOptionName}` : product.name,
      bodyHtml: `
        <p style="margin:0 0 8px;"><strong>Product:</strong> ${esc(product.name)}</p>
        ${product.kitOptionName ? `<p style="margin:0 0 8px;"><strong>Kit option:</strong> ${esc(product.kitOptionName)}</p>` : ""}
        <p style="margin:0 0 8px;"><strong>Stock remaining:</strong> ${product.stock}</p>
        <p style="margin:0;"><strong>Low-stock threshold:</strong> ${product.lowStockThreshold}</p>
      `,
      ctaLabel: "Update Inventory",
      ctaHref: product.kitOptionName
        ? `${siteUrl()}/admin/projects`
        : `${siteUrl()}/admin/inventory?stock=${isOutOfStock ? "out" : "low"}`,
    }),
  };
}

export function adminLowStockSummaryEmail(products) {
  const rows = products
    .map((p) => {
      const threshold = Number.isFinite(p.lowStockThreshold) ? p.lowStockThreshold : 5;
      return `<tr><td style="padding:6px 0;border-bottom:1px solid #f0ecf7;">${esc(p.name)}${p.kitOptionName ? `<small style="display:block;color:#6526c7;">${esc(p.kitOptionName)}</small>` : ""}<small style="display:block;color:#7a708c;">Threshold: ${threshold}</small></td><td align="right" style="padding:6px 0;border-bottom:1px solid #f0ecf7;font-weight:700;color:#b91c1c;">${p.stock} left</td></tr>`;
    })
    .join("");
  return {
    subject: `[Admin] Daily Low Stock Summary (${products.length} item${products.length === 1 ? "" : "s"})`,
    html: renderEmailLayout({
      title: "Low Stock Summary",
      subtitle: `${products.length} published item(s) at or below threshold`,
      bodyHtml: `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:13px;">${rows}</table>`,
      ctaLabel: "Update Inventory",
      ctaHref: `${siteUrl()}/admin/inventory?stock=low`,
    }),
  };
}
