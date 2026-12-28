"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import dynamic from "next/dynamic";
import { usePathname, useRouter } from "next/navigation";
import { adminLoginSchema, articleSchema, categorySchema, productSchema, seoSettingsSchema } from "./lib/adminSchemas.js";
import { createSampleCsv } from "./lib/csvParser.js";
import { submitWithRecaptcha } from "./lib/useRecaptcha.js";
import { createDefaultSeoSettings, SEO_PAGE_DEFINITIONS } from "./lib/seoDefaults.js";
import { slugifyProjectTitle } from "./lib/projectSlugs.js";
import { getProjectFromPrice } from "./lib/projectKitOptions.js";
import { getCategoryDepth, getCategoryRoot, resolveProductFormCategories } from "./lib/productTaxonomy.js";
import { buildAdminCategoryRows, getAdminCategoryParentId, getAdminCategoryParentOptions } from "./lib/adminCategoryTree.js";
import { formatSpecifications, normalizeSpecifications } from "./lib/productSpecifications.js";
import { uploadFilesToMediaLibrary } from "./components/AdminMediaPicker.jsx";
import AdminConfirmModal from "./components/AdminConfirmModal.jsx";
import { GETTING_STARTED_STEPS } from "./lib/adminHelpGuide.js";

const MediaPage = dynamic(() => import("./components/AdminMediaPicker.jsx").then((m) => m.MediaPage), { ssr: false });
const MediaPickerModal = dynamic(() => import("./components/AdminMediaPicker.jsx").then((m) => m.MediaPickerModal), { ssr: false });
const BackupRestorePanel = dynamic(() => import("./components/BackupRestorePanel.jsx"), { ssr: false });
const ClearDataPanel = dynamic(() => import("./components/ClearDataPanel.jsx"), { ssr: false });
const HelpGuidePage = dynamic(() => import("./components/HelpGuidePage.jsx"), { ssr: false });

const HugeRichTextEditor = dynamic(() => import("./components/RichTextEditor.jsx"), {
  ssr: false,
  loading: () => <div className="admin-loading"><span className="admin-spinner" /> Loading editor…</div>,
});

const navigationGroups = [
  {
    label: "WORKSPACE",
    items: [
      ["dashboard", "Overview", "overview", "/admin"],
      ["products", "Products", "products", "/admin/products"],
      ["inventory", "Inventory", "inventory", "/admin/inventory"],
      ["projects", "Ready-made projects", "projects", "/admin/projects"],
      ["categories", "Categories", "categories", "/admin/categories"],
      ["articles", "Blogs & tutorials", "articles", "/admin/articles"],
      ["media", "Media", "image", "/admin/media"],
    ],
  },
  {
    label: "SALES",
    items: [
      ["orders", "Orders", "orders", "/admin/orders"],
      ["customers", "Customers", "customers", "/admin/customers"],
      ["analytics", "Analytics", "analytics", "/admin/analytics"],
    ],
  },
  {
    label: "SYSTEM",
    items: [
      ["settings", "Settings", "settings", "/admin/settings"],
      ["help", "Help", "help", "/admin/help"],
    ],
  },
];
const navigation = navigationGroups.flatMap((group) => group.items);
const lineIconArtwork = {
  overview: <><rect x="3.5" y="3.5" width="7" height="7" rx="1" /><rect x="13.5" y="3.5" width="7" height="7" rx="1" /><rect x="3.5" y="13.5" width="7" height="7" rx="1" /><rect x="13.5" y="13.5" width="7" height="7" rx="1" /></>,
  products: <><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z" /><path d="m4.5 7.8 7.5 4.3 7.5-4.3M12 12v8.5" /></>,
  inventory: <><path d="M4 4.5h16v6H4zM4 13.5h7v6H4zM14 13.5h6v6h-6z" /><path d="M8 7.5h8M7.5 16.5h.01M17 16.5h.01" /></>,
  projects: <><path d="M12 3.5 14 9l5.5 2-5.5 2-2 5.5L10 13l-5.5-2L10 9l2-5.5Z" /><path d="m18.5 16 .8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2Z" /></>,
  categories: <><path d="M3.5 6.5h7l2 2h8v10h-17z" /><path d="M3.5 8.5v-3h7l2 2" /></>,
  articles: <><path d="M5 4.5h10a4 4 0 0 1 4 4v11H9a4 4 0 0 1-4-4v-11Z" /><path d="M5 15.5a4 4 0 0 1 4-4h10M9 8h6" /></>,
  orders: <><path d="M5 8h14l1 12H4L5 8Z" /><path d="M9 8V6a3 3 0 0 1 6 0v2M8 12h8" /></>,
  customers: <><circle cx="9" cy="8" r="3" /><path d="M3.5 20v-1.5a5.5 5.5 0 0 1 11 0V20zM16 5.5a3 3 0 0 1 0 5.8M18 14a4 4 0 0 1 2.5 3.7V20" /></>,
  analytics: <><path d="M4 20V11M10 20V5M16 20v-8M22 20H2" /><path d="m3 8 6-4 5 5 7-6" /></>,
  settings: <><circle cx="12" cy="12" r="3" /><path d="m19.4 15 .1.1a1.8 1.8 0 0 1-2.5 2.5l-.1-.1a1.8 1.8 0 0 0-3 .9v.2a1.8 1.8 0 0 1-3.6 0v-.2a1.8 1.8 0 0 0-3-.9l-.1.1a1.8 1.8 0 0 1-2.5-2.5l.1-.1a1.8 1.8 0 0 0-.9-3h-.2a1.8 1.8 0 0 1 0-3.6h.2a1.8 1.8 0 0 0 .9-3l-.1-.1a1.8 1.8 0 0 1 2.5-2.5l.1.1a1.8 1.8 0 0 0 3-.9v-.2a1.8 1.8 0 0 1 3.6 0v.2a1.8 1.8 0 0 0 3 .9l.1-.1a1.8 1.8 0 0 1 2.5 2.5l-.1.1a1.8 1.8 0 0 0 .9 3h.2a1.8 1.8 0 0 1 0 3.6h-.2a1.8 1.8 0 0 0-.9 3Z" /></>,
  security: <><path d="M12 3 19 6v5c0 4.5-3 7.7-7 10-4-2.3-7-5.5-7-10V6l7-3Z" /><path d="m9 12 2 2 4-4" /></>,
  store: <><path d="M4 10v10h16V10M3 4h18l1 5a3 3 0 0 1-5 2 3 3 0 0 1-5 0 3 3 0 0 1-5 0 3 3 0 0 1-5-2l1-5Z" /><path d="M9 20v-5h6v5" /></>,
  upload: <><path d="M12 16V4m0 0L7 9m5-5 5 5" /><path d="M5 14v5h14v-5" /></>,
  download: <><path d="M12 4v12m0 0 5-5m-5 5-5-5" /><path d="M5 17v3h14v-3" /></>,
  bell: <><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" /><path d="M10 21h4" /></>,
  mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></>,
  integrations: <><circle cx="7" cy="7" r="2.5" /><circle cx="17" cy="17" r="2.5" /><path d="M9 7h6a2 2 0 0 1 2 2v5M15 17H9a2 2 0 0 1-2-2v-5" /></>,
  seo: <><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.5 4.5M8 11h5.5M8 8.5h5.5M8 13.5h3" /></>,
  bold: <><path d="M7 4.5h5.5a3.5 3.5 0 0 1 0 7H7z" /><path d="M7 11.5h6.5a4 4 0 0 1 0 8H7z" /></>,
  italic: <><path d="M14 4h6M4 20h6M14 4 10 20" /></>,
  underline: <><path d="M7 4v7a5 5 0 0 0 10 0V4M5 20h14" /></>,
  list: <><path d="M9 6h11M9 12h11M9 18h11" /><circle cx="4.5" cy="6" r=".7" /><circle cx="4.5" cy="12" r=".7" /><circle cx="4.5" cy="18" r=".7" /></>,
  quote: <><path d="M9 11H4V6h7v6l-4 6M20 11h-5V6h7v6l-4 6" /></>,
  link: <><path d="m10 13.5 4-4M8.5 15l-1 1a4 4 0 0 1-5.5-5.8l4-4A4 4 0 0 1 12 6M15.5 9l1-1A4 4 0 0 1 22 13.8l-4 4A4 4 0 0 1 12 18" /></>,
  image: <><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="8.5" cy="9" r="1.5" /><path d="m4 17 5-5 3 3 3-4 5 6" /></>,
  table: <><rect x="3" y="4" width="18" height="16" rx="1" /><path d="M3 9.5h18M3 14.5h18M9 4v16M15 4v16" /></>,
  code: <><path d="m8 7-5 5 5 5M16 7l5 5-5 5M14 4l-4 16" /></>,
  divider: <><path d="M4 8h16M4 16h16" /><path d="M8 12h8" /></>,
  help: <><circle cx="12" cy="12" r="9" /><path d="M9.5 9.5a2.5 2.5 0 0 1 4.5 1.5c0 1.7-2 2.2-2 3.5" /><circle cx="12" cy="17.5" r=".6" fill="currentColor" /></>,
};
function LineIcon({ name }) {
  return <svg className="admin-line-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{lineIconArtwork[name]}</svg>;
}
function TrashIcon() {
  return <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3.5 6.5h17M9 6.5V4h6v2.5m3.5 0-.8 14h-12l-.8-14M10 10v7m4-7v7" /></svg>;
}
const orderStatuses = ["Placed", "Packed", "Shipped", "Out for delivery", "Delivered", "Cancelled"];
const money = (value) => `₹${Number(value || 0).toLocaleString("en-IN")}`;
const dateText = (value) => value ? new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—";
const slugify = (value) => value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

async function api(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: { ...(options.body ? { "Content-Type": "application/json" } : {}), ...options.headers },
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const details = Array.isArray(result.details)
      ? result.details.map((detail) => [detail.field, detail.message].filter(Boolean).join(": ")).join(" ")
      : "";
    throw new Error([result.error, details].filter(Boolean).join(" ") || `Request failed (${response.status}).`);
  }
  return result;
}

async function uploadImageToCloudinary(file, folder = "Other") {
  const { items } = await uploadFilesToMediaLibrary({ files: [file], folder });
  if (!items?.[0]?.url) throw new Error("Image upload failed.");
  return items[0].url;
}

function Toast({ toast, dismiss }) {
  if (!toast) return null;
  return <div className={`admin-toast admin-toast--${toast.type}`} role="status">{toast.message}<button type="button" aria-label="Dismiss message" onClick={dismiss}>×</button></div>;
}

export function AdminFrame({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifItems, setNotifItems] = useState([]);
  const [notifUnread, setNotifUnread] = useState(0);
  const notifRef = useRef(null);
  const navScrollRef = useRef(null);
  const lastOrderNotifRef = useRef(undefined);
  const active = navigation.find(([key, , , href]) => key === "dashboard" ? pathname === href : pathname.startsWith(href))?.[0] || "dashboard";
  const title = navigation.find(([key]) => key === active)?.[1] || "Admin";

  useEffect(() => {
    const activeLink = navScrollRef.current?.querySelector("a.is-active");
    if (activeLink) {
      activeLink.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  }, [active, drawerOpen]);

  useEffect(() => {
    let activePoll = true;
    const poll = () => {
      api("/api/admin/notifications")
        .then((data) => {
          if (!activePoll) return;
          setNotifItems(Array.isArray(data.items) ? data.items.slice(0, 10) : []);
          setNotifUnread(Number(data.unreadCount) || 0);
          if (lastOrderNotifRef.current !== undefined && data.latestOrderId && data.latestOrderId !== lastOrderNotifRef.current) {
            setToast({ type: "success", message: "New order received" });
          }
          lastOrderNotifRef.current = data.latestOrderId || null;
        })
        .catch(() => {});
    };
    poll();
    const timer = window.setInterval(poll, 30000);
    return () => {
      activePoll = false;
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (!notifOpen) return undefined;
    const closeOutside = (event) => {
      if (notifRef.current && !notifRef.current.contains(event.target)) setNotifOpen(false);
    };
    const closeEsc = (event) => {
      if (event.key === "Escape") setNotifOpen(false);
    };
    document.addEventListener("mousedown", closeOutside);
    window.addEventListener("keydown", closeEsc);
    return () => {
      document.removeEventListener("mousedown", closeOutside);
      window.removeEventListener("keydown", closeEsc);
    };
  }, [notifOpen]);

  async function markAllAdminNotifsRead() {
    try {
      await api("/api/admin/notifications", { method: "PATCH", body: JSON.stringify({ markAll: true }) });
      setNotifItems((items) => items.map((item) => ({ ...item, isRead: true })));
      setNotifUnread(0);
    } catch {}
  }

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(null), 3600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!drawerOpen) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setDrawerOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [drawerOpen]);

  async function logout() {
    try {
      await api("/api/admin/auth/logout", { method: "POST" });
      router.replace("/admin/login");
    } catch (error) {
      setToast({ type: "error", message: error.message });
    }
  }

  return (
    <div className="admin-root">
      {drawerOpen && <button className="admin-drawer-scrim" type="button" aria-label="Close navigation" onClick={() => setDrawerOpen(false)} />}
      <aside className={`admin-sidebar${drawerOpen ? " is-open" : ""}`}>
        <a className="admin-brand" href="/admin"><span className="admin-brand__mark">M</span><span>Mitra<span>Shop</span><small>CONTROL PANEL</small></span></a>
        <div className="admin-nav-scroll" ref={navScrollRef}>
          {navigationGroups.map((group) => (
            <div className="admin-nav-group" key={group.label}>
              <p className="admin-nav-label">{group.label}</p>
              <nav className="admin-nav" aria-label={`${group.label} navigation`}>
                {group.items.map(([key, label, icon, href]) => (
                  <a key={key} href={href} className={active === key ? "is-active" : ""} onClick={() => setDrawerOpen(false)}>
                    <span className="admin-nav__icon"><LineIcon name={icon} /></span><span>{label}</span>
                  </a>
                ))}
              </nav>
            </div>
          ))}
        </div>
        <div className="admin-sidebar__bottom"><span className="admin-avatar">A</span><div><strong>Store admin</strong><small>Administrator</small></div></div>
      </aside>
      <div className="admin-main">
        <header className="admin-topbar">
          <button className="admin-menu-button" type="button" aria-label="Open navigation" onClick={() => setDrawerOpen(true)}>☰</button>
          <div><p>MITRA SHOP / ADMIN</p><h1>{title}</h1></div>
          <div className="admin-topbar__actions">
            <div className="admin-notif-wrap" ref={notifRef}>
              <button
                type="button"
                className="admin-bell-button"
                aria-label={`Notifications${notifUnread > 0 ? `, ${notifUnread} unread` : ""}`}
                aria-expanded={notifOpen}
                onClick={() => setNotifOpen((open) => !open)}
              >
                <LineIcon name="bell" />
                {notifUnread > 0 && <span className="admin-bell-badge">{notifUnread > 99 ? "99+" : notifUnread}</span>}
              </button>
              {notifOpen && (
                <div className="admin-notif-dropdown" role="dialog" aria-label="Admin notifications">
                  <div className="admin-notif-dropdown__head">
                    <strong>Notifications</strong>
                    {notifUnread > 0 && <button type="button" onClick={markAllAdminNotifsRead}>Mark all read</button>}
                  </div>
                  {notifItems.length === 0 ? (
                    <p className="admin-notif-dropdown__empty">No notifications yet.</p>
                  ) : (
                    <ul className="admin-notif-dropdown__list">
                      {notifItems.map((item) => (
                        <li key={item._id} className={item.isRead ? "" : "is-unread"}>
                          <a href={item.link || "/admin/notifications"} onClick={() => setNotifOpen(false)}>
                            <strong>{item.title}</strong>
                            <span>{item.message}</span>
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="admin-notif-dropdown__foot">
                    <a href="/admin/notifications" onClick={() => setNotifOpen(false)}>View all</a>
                  </div>
                </div>
              )}
            </div>
            <button className="admin-logout" type="button" onClick={logout}>Sign out <span aria-hidden="true">↗</span></button>
          </div>
        </header>
        <main className="admin-content">{children}</main>
      </div>
      <Toast toast={toast} dismiss={() => setToast(null)} />
    </div>
  );
}

export function AdminLogin() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event) {
    event.preventDefault();
    const parsed = adminLoginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || "Enter valid credentials.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const { response, data } = await submitWithRecaptcha("admin_login", (recaptchaToken) => fetch("/api/admin/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...parsed.data, recaptchaToken }),
      }));
      if (!response.ok) throw new Error(data.error || `Request failed (${response.status}).`);
      const next = new URLSearchParams(window.location.search).get("next");
      router.replace(next?.startsWith("/admin") && next !== "/admin/login" ? next : "/admin");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="admin-login-page">
      <form className="admin-login-card" onSubmit={submit}>
        <a className="admin-brand admin-brand--login" href="/"><span className="admin-brand__mark">M</span><span>Mitra<span>Shop</span><small>ADMINISTRATOR ACCESS</small></span></a>
        <div className="admin-login-card__intro"><span className="admin-eyebrow">WELCOME BACK</span><h1>Sign in to your store</h1><p>Use your administrator account to manage the shop.</p></div>
        {error && <p className="admin-form-error" role="alert">{error}</p>}
        <label className="admin-field">Email address<input type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
        <label className="admin-field">Password<input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required /></label>
        <button className="admin-button admin-button--primary admin-login-submit" type="submit" disabled={busy}>{busy ? "Loading..." : "Sign in"}</button>
        <p className="admin-login-footnote">Authorized store administrators only.</p>
      </form>
    </main>
  );
}

function getHelpTopicFromPath(pathname = "") {
  if (pathname.includes("/products")) return "products";
  if (pathname.includes("/projects")) return "projects";
  if (pathname.includes("/categories")) return "categories";
  if (pathname.includes("/media")) return "media";
  if (pathname.includes("/orders")) return "orders";
  if (pathname.includes("/customers")) return "customers";
  if (pathname.includes("/notifications")) return "notifications";
  if (pathname.includes("/emails")) return "emails";
  if (pathname.includes("/settings/backup")) return "backup";
  if (pathname.includes("/settings/clear-data")) return "clear-data";
  if (pathname.includes("/settings")) return "settings";
  return "";
}

function SectionHeading({ title, description, action, className = "", helpTopic }) {
  const pathname = usePathname();
  const topic = helpTopic ?? getHelpTopicFromPath(pathname);
  const helpHref = topic ? `/admin/help?topic=${topic}` : "/admin/help";
  return (
    <div className={`admin-section-heading ${className}`.trim()}>
      <div>
        <span className="admin-eyebrow">STORE MANAGEMENT</span>
        <div className="admin-heading-row">
          <h2>{title}</h2>
          <a className="admin-help-dot" href={helpHref} title="Is page ki guide kholein" aria-label={`Open help guide for ${title}`}>?</a>
        </div>
        <p>{description}</p>
      </div>
      {action}
    </div>
  );
}

function useSettingsSaveAction(saveActionRef, action) {
  const actionRef = useRef(action);
  actionRef.current = action;
  useEffect(() => {
    if (!saveActionRef) return undefined;
    const registeredAction = () => actionRef.current?.();
    saveActionRef.current = registeredAction;
    return () => {
      if (saveActionRef.current === registeredAction) saveActionRef.current = null;
    };
  }, [saveActionRef]);
}

function EmptyState({ children = "Nothing to show yet." }) {
  return <div className="admin-empty"><span aria-hidden="true">◇</span><strong>{children}</strong></div>;
}

function StatusPill({ status }) {
  const tone = String(status || "").toLowerCase().replace(/\s+/g, "-");
  return <span className={`admin-status admin-status--${tone}`}>{status || "—"}</span>;
}

function MetricCard({ label, value, note, icon }) {
  return <article className="admin-metric"><span className="admin-metric__icon">{icon}</span><p>{label}</p><strong>{value}</strong><small>{note}</small></article>;
}

function getLowStockThreshold(item) {
  return Number.isFinite(item.lowStockThreshold) ? item.lowStockThreshold : 5;
}

function DataTable({ headers, rows, emptyText = "No records found.", tableClassName = "" }) {
  if (!rows.length) return <EmptyState>{emptyText}</EmptyState>;
  return (
    <div className="admin-table-wrap">
      <table className={`admin-table ${tableClassName}`.trim()}>
        <thead><tr>{headers.map((header) => <th key={header}>{header}</th>)}</tr></thead>
        <tbody>{rows}</tbody>
      </table>
    </div>
  );
}

function RowActionsMenu({ primaryLabel = "Edit", primaryHref = "", onPrimary, items = [] }) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0, flipUp: false });
  const triggerRef = useRef(null);
  const portalMenuRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const closeOutside = (event) => {
      if (triggerRef.current?.contains(event.target)) return;
      if (portalMenuRef.current?.contains(event.target)) return;
      setOpen(false);
    };
    const closeEsc = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    const closeScroll = () => setOpen(false);
    document.addEventListener("mousedown", closeOutside);
    window.addEventListener("keydown", closeEsc);
    window.addEventListener("scroll", closeScroll, true);
    window.addEventListener("resize", closeScroll);
    return () => {
      document.removeEventListener("mousedown", closeOutside);
      window.removeEventListener("keydown", closeEsc);
      window.removeEventListener("scroll", closeScroll, true);
      window.removeEventListener("resize", closeScroll);
    };
  }, [open]);

  function toggleMenu() {
    if (open) {
      setOpen(false);
      return;
    }
    const rect = triggerRef.current?.getBoundingClientRect();
    if (rect) {
      const menuWidth = 178;
      const estimatedHeight = items.length * 40 + 16;
      const viewportPadding = 8;
      const availableHeight = Math.max(0, window.innerHeight - viewportPadding * 2);
      const menuHeight = Math.min(estimatedHeight, availableHeight);
      const spaceBelow = window.innerHeight - rect.bottom - viewportPadding;
      const spaceAbove = rect.top - viewportPadding;
      const flipUp = spaceBelow < estimatedHeight && spaceAbove > spaceBelow;
      const left = Math.max(8, Math.min(window.innerWidth - menuWidth - 8, rect.right - menuWidth));
      const requestedTop = flipUp ? rect.top - menuHeight - 4 : rect.bottom + 4;
      const top = Math.max(viewportPadding, Math.min(window.innerHeight - menuHeight - viewportPadding, requestedTop));
      setCoords({ top, left, flipUp });
    }
    setOpen(true);
  }

  return (
    <div className="admin-row-actions">
      {primaryHref ? (
        <a className="admin-row-edit-btn" href={primaryHref}>{primaryLabel}</a>
      ) : (
        <button className="admin-row-edit-btn" type="button" onClick={onPrimary}>{primaryLabel}</button>
      )}
      {items.length > 0 && (
        <div className="admin-row-menu-wrap">
          <button
            ref={triggerRef}
            type="button"
            className="admin-row-more-btn"
            aria-label="More actions"
            aria-expanded={open}
            onClick={toggleMenu}
          >
            ⋯
          </button>
          {open && typeof document !== "undefined" && createPortal(
            <div
              ref={portalMenuRef}
              className="admin-row-menu admin-row-menu--portal"
              role="menu"
              style={{ top: `${coords.top}px`, left: `${coords.left}px` }}
            >
              {items.map((entry, idx) => (
                entry.href ? (
                  <a
                    key={`${entry.label}-${idx}`}
                    href={entry.href}
                    target={entry.external ? "_blank" : undefined}
                    rel={entry.external ? "noreferrer" : undefined}
                    className={entry.danger ? "is-danger" : ""}
                    onClick={() => setOpen(false)}
                  >
                    {entry.label}
                  </a>
                ) : (
                  <button
                    key={`${entry.label}-${idx}`}
                    type="button"
                    className={entry.danger ? "is-danger" : ""}
                    onClick={() => {
                      setOpen(false);
                      entry.onClick?.();
                    }}
                  >
                    {entry.label}
                  </button>
                )
              ))}
            </div>,
            document.body,
          )}
        </div>
      )}
    </div>
  );
}

function GettingStartedChecklist() {
  const [doneIds, setDoneIds] = useState([]);

  useEffect(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem("mitra-admin-checklist") || "[]");
      if (Array.isArray(saved)) setDoneIds(saved);
    } catch {}
  }, []);

  function toggleStep(id) {
    setDoneIds((prev) => {
      const next = prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id];
      try {
        window.localStorage.setItem("mitra-admin-checklist", JSON.stringify(next));
      } catch {}
      return next;
    });
  }

  return (
    <section className="admin-panel admin-checklist-panel" aria-label="Getting started checklist">
      <div className="admin-panel__heading">
        <div>
          <h3>Getting started ({doneIds.length}/5)</h3>
          <p>Naye store ko launch karne ke 5 asaan steps.</p>
        </div>
        <a className="admin-text-link" href="/admin/help">Full guide →</a>
      </div>
      <div className="admin-checklist-list">
        {GETTING_STARTED_STEPS.map((step) => {
          const checked = doneIds.includes(step.id);
          return (
            <div key={step.id} className={`admin-checklist-item${checked ? " is-done" : ""}`}>
              <label className="admin-check" style={{ margin: 0 }}>
                <input type="checkbox" checked={checked} onChange={() => toggleStep(step.id)} />
                <div>
                  <strong>{step.title}</strong>
                  <small>{step.description}</small>
                </div>
              </label>
              <a className="admin-inline-button" href={step.href}>Open</a>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function DashboardPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [period, setPeriod] = useState("30d");
  useEffect(() => {
    setError("");
    setData(null);
    api(`/api/admin/dashboard?period=${period}`).then(setData).catch((err) => setError(err.message));
  }, [period]);
  if (error) return <p className="admin-notice admin-notice--error" role="alert">{error}</p>;
  if (!data) return <div className="admin-loading"><span className="admin-spinner" /> Loading dashboard…</div>;
  const maxRevenue = Math.max(1, ...data.salesSeries.map((entry) => entry.revenue));
  return (
    <>
      <SectionHeading title="Store overview" description="Reporting period: live store activity." action={
        <label className="admin-field admin-field--compact">Period
          <select value={period} onChange={(event) => setPeriod(event.target.value)}>
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="90d">Last 90 days</option>
            <option value="all">All time</option>
          </select>
        </label>
      } />
      <div className="admin-metrics">
        <MetricCard label="Gross revenue" value={money(data.grossRevenue)} note="Excludes cancelled orders" icon="₹" />
        <MetricCard label="Orders" value={data.orderCount} note="All orders in period" icon="▧" />
        <MetricCard label="Average order" value={money(data.averageOrderValue)} note="Eligible orders only" icon="≈" />
        <MetricCard label="Pending orders" value={data.pendingOrders} note="Awaiting completion" icon="◷" />
        <MetricCard label="Low stock" value={data.lowStock} note="Published products at/below threshold" icon="!" />
      </div>
      <div className="admin-metrics admin-metrics--secondary">
        <MetricCard label="Out of stock" value={data.outOfStock} note="Published products" icon="0" />
        <MetricCard label="New customers" value={data.newCustomers} note="Joined in period" icon="♙" />
      </div>
      <GettingStartedChecklist />
      <div className="admin-overview-grid">
        <section className="admin-panel">
          <div className="admin-panel__heading"><div><h3>Sales trend</h3><p>Gross revenue by day</p></div></div>
          {data.salesSeries.length ? <div className="admin-chart" role="img" aria-label="Sales revenue chart">
            {data.salesSeries.map((entry) => <div className="admin-chart__column" key={entry._id}>
              <span className="admin-chart__value">{money(entry.revenue)}</span>
              <i style={{ height: `${Math.max(4, (entry.revenue / maxRevenue) * 100)}%` }} />
              <small>{entry._id.slice(5)}</small>
            </div>)}
          </div> : <EmptyState>No sales history for this period.</EmptyState>}
        </section>
        <section className="admin-panel">
          <div className="admin-panel__heading"><div><h3>Order status</h3><p>Distribution for period</p></div></div>
          {data.statusBreakdown.length ? <div className="admin-status-breakdown">{data.statusBreakdown.map((entry) => <div key={entry._id || "Unknown"}><span><StatusPill status={entry._id || "Unknown"} /></span><strong>{entry.count}</strong></div>)}</div> : <EmptyState>No order status data.</EmptyState>}
        </section>
      </div>
      <div className="admin-overview-grid">
        <section className="admin-panel">
          <div className="admin-panel__heading"><div><h3>Top-selling products</h3><p>Ranked by quantity sold</p></div></div>
          {data.topProducts.length ? <DataTable headers={["Product", "Sold", "Revenue"]} rows={data.topProducts.map((item) => <tr key={item._id}><td data-label="Product"><strong>{item._id}</strong></td><td data-label="Sold">{item.quantity}</td><td data-label="Revenue">{money(item.revenue)}</td></tr>)} /> : <EmptyState>No product sales yet.</EmptyState>}
        </section>
        <section className="admin-panel">
          <div className="admin-panel__heading"><div><h3>Low stock</h3><p>Published products at or below their threshold</p></div><a className="admin-text-link" href="/admin/inventory?stock=low">Inventory →</a></div>
          {data.lowStockItems.length ? <DataTable headers={["Product", "Stock", "Threshold", "Action"]} rows={data.lowStockItems.map((item) => <tr key={item._id}><td data-label="Product"><strong>{item.name}</strong></td><td data-label="Stock">{item.stock}</td><td data-label="Threshold">{getLowStockThreshold(item)}</td><td data-label="Action"><a className="admin-inline-button" href="/admin/inventory?stock=low">Update stock</a></td></tr>)} /> : <EmptyState>All published products are well stocked.</EmptyState>}
        </section>
      </div>
      <section className="admin-panel">
        <div className="admin-panel__heading"><div><h3>Latest orders</h3><p>Most recent customer orders</p></div><a className="admin-text-link" href="/admin/orders">All orders <span>→</span></a></div>
        <DataTable headers={["Order", "Customer", "Date", "Total", "Status"]} rows={data.latestOrders.map((order) => <tr key={order._id}><td data-label="Order"><strong>#{order.orderId}</strong></td><td data-label="Customer"><span>{order.customer?.fullName}</span><small>{order.customer?.email}</small></td><td data-label="Date">{dateText(order.createdAt)}</td><td data-label="Total">{money(order.total)}</td><td data-label="Status"><StatusPill status={order.status} /></td></tr>)} emptyText="New orders will appear here." />
      </section>
    </>
  );
}

const emptyProduct = (type = "product") => ({
  name: "", shortName: "", slug: "", description: "", images: [], price: "", mrp: "", stock: "", lowStockThreshold: 5, sku: "",
  category: "", subcategory: "", brand: "", weight: "", tags: [], specifications: "",
  metaTitle: "", metaDescription: "", focusKeyword: "", shareImage: "",
  type, level: type === "project" ? "Beginner" : "",
  included: [], kitOptions: type === "project" ? [{
    name: "Standard", description: "", price: "", mrp: "", stock: 0, sku: "",
    includes: [], enabled: true, isDefault: true, recommended: false,
  }] : [], featured: false, status: "draft", rating: 0, reviews: 0, badge: "",
});
const emptyCategory = () => ({ name: "", slug: "", parent: null, image: "", description: "", metaTitle: "", metaDescription: "", order: 0, active: true, status: "published" });
const emptyArticle = () => ({
  title: "", slug: "", type: "blog", excerpt: "", content: "", coverImage: "",
  metaTitle: "", metaDescription: "", focusKeyword: "", shareImage: "", coverImageAlt: "",
  author: "", status: "draft",
});

function ProductEditor({ item, type, categories, onClose, onSaved, notify }) {
  const taxonomy = resolveProductFormCategories(item, categories);
  const initialForm = item ? {
    ...emptyProduct(type),
    ...item,
    ...taxonomy,
    images: item.images || [],
    price: item.price ?? "",
    mrp: item.mrp ?? "",
    stock: item.stock ?? "",
    weight: item.weight || "",
    tags: Array.isArray(item.tags) ? item.tags : [],
    specifications: item.specifications || [],
    included: item.included || [],
    kitOptions: type === "project" && item.kitOptions?.length ? item.kitOptions : type === "project" ? [{
      name: "Standard",
      description: "",
      price: item.price ?? "",
      mrp: item.mrp ?? "",
      stock: item.stock ?? 0,
      sku: item.sku || "",
      includes: item.included || [],
      enabled: true,
      isDefault: true,
      recommended: false,
    }] : [],
  } : emptyProduct(type);
  const [form, setForm] = useState(initialForm);
  const [includedInput, setIncludedInput] = useState((item?.included || []).join(", "));
  const [tagsInput, setTagsInput] = useState((Array.isArray(item?.tags) ? item.tags : []).join(", "));
  const [specsInput, setSpecsInput] = useState(() => {
    return formatSpecifications(item?.specifications);
  });
  const [projectSlugEdited, setProjectSlugEdited] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [invalidField, setInvalidField] = useState("");
  const [mediaPickerOpen, setMediaPickerOpen] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [dragImageIndex, setDragImageIndex] = useState(null);
  const modalRef = useRef(null);
  const parentCategories = categories.filter((category) => !category.parent && (type !== "product" || category.slug !== "ready-made-projects"));
  const subcategoryOptions = form.category
    ? categories.filter((category) => String(category._id) !== form.category
      && String(getCategoryRoot(category, categories)?._id || "") === form.category
      && (type !== "product" || getCategoryRoot(category, categories)?.slug !== "ready-made-projects"))
    : [];

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
    if (invalidField === field) setInvalidField("");
  }

  function updateKitOption(index, field, value) {
    const options = form.kitOptions.map((option) => ({ ...option }));
    if (field === "isDefault" && value) {
      options.forEach((option, optionIndex) => { option.isDefault = optionIndex === index; });
    } else if (field === "recommended" && value) {
      options.forEach((option, optionIndex) => { option.recommended = optionIndex === index; });
    } else {
      options[index][field] = value;
      if (field === "enabled" && !value && options[index].isDefault) {
        options[index].isDefault = false;
        const nextEnabled = options.findIndex((option) => option.enabled);
        if (nextEnabled >= 0) options[nextEnabled].isDefault = true;
      }
    }
    update("kitOptions", options);
  }

  function addKitOption() {
    if (form.kitOptions.length >= 6) return;
    update("kitOptions", [...form.kitOptions, {
      name: "", description: "", price: "", mrp: "", stock: 0, sku: "",
      includes: [], enabled: true, isDefault: false, recommended: false,
    }]);
  }

  function moveKitOption(index, direction) {
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= form.kitOptions.length) return;
    const options = [...form.kitOptions];
    [options[index], options[nextIndex]] = [options[nextIndex], options[index]];
    update("kitOptions", options);
  }

  function updateName(value) {
    update("name", value);
    if (type === "project" && !projectSlugEdited) {
      update("slug", slugifyProjectTitle(value));
    } else if (type === "product" && !item) {
      update("slug", slugify(value));
    }
  }

  function updateSlug(value) {
    update("slug", type === "project" ? slugifyProjectTitle(value) : slugify(value));
    if (type === "project") setProjectSlugEdited(true);
  }

  async function uploadImages(fileList) {
    if (!fileList?.length) return;
    setBusy(true);
    setUploadProgress(5);
    setError("");
    try {
      const { items, warnings } = await uploadFilesToMediaLibrary({
        files: fileList,
        folder: type === "project" ? "Projects" : "Products",
        onProgress: setUploadProgress,
      });
      if (warnings.length) setError(warnings.join(" "));
      if (items.length) {
        update("images", [...form.images, ...items.map((entry) => entry.url)].slice(0, 12));
        notify(`${items.length} image${items.length > 1 ? "s" : ""} uploaded.`, "success");
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
      setUploadProgress(0);
    }
  }

  function moveProductImage(fromIndex, toIndex) {
    if (fromIndex === toIndex || toIndex < 0 || toIndex >= form.images.length) return;
    const next = [...form.images];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);
    update("images", next);
  }

  function focusField(field) {
    setInvalidField(field);
    window.requestAnimationFrame(() => {
      const target = modalRef.current?.querySelector(`[data-field="${field}"]`);
      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "center" });
        target.focus?.();
      }
    });
  }

  async function saveWithStatus(targetStatus) {
    const nextStatus = targetStatus || form.status || "draft";
    const enabledOptions = form.kitOptions.filter((option) => option.enabled);
    const cheapestOption = enabledOptions.reduce((lowest, option) => !lowest || Number(option.price) < Number(lowest.price) ? option : lowest, null);
    const defaultOption = enabledOptions.find((option) => option.isDefault) || enabledOptions[0];
    const payload = {
      ...form,
      status: nextStatus,
      type,
      slug: (form.slug || "").trim() || (type === "project" ? slugifyProjectTitle(form.name) : slugify(form.name)),
      tags: tagsInput.split(",").map((value) => value.trim()).filter(Boolean),
      specifications: normalizeSpecifications(specsInput),
      included: includedInput.split(",").map((value) => value.trim()).filter(Boolean),
      ...(type === "project" ? {
        price: cheapestOption?.price !== undefined && cheapestOption?.price !== "" ? cheapestOption.price : form.price,
        mrp: cheapestOption?.mrp ?? null,
        stock: defaultOption?.stock === "Unlimited" ? 0 : defaultOption?.stock ?? 0,
        sku: defaultOption?.sku || "",
        kitOptions: form.kitOptions.map((option) => ({
          ...option,
          price: option.price === "" || option.price === undefined ? 0 : option.price,
          stock: typeof option.stock === "string" && option.stock.trim().toLowerCase() === "unlimited" ? null : option.stock,
          includes: typeof option.includes === "string" ? option.includes.split("\n").map((value) => value.trim()).filter(Boolean) : option.includes,
        })),
      } : {}),
    };
    const parsed = productSchema.safeParse(payload);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      const field = String(issue?.path?.[0] || "");
      setError(issue?.message || "Please correct the form.");
      if (field) focusField(field);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const route = item ? `/api/admin/products/${item._id}` : "/api/admin/products";
      const result = await api(route, { method: item ? "PATCH" : "POST", body: JSON.stringify(parsed.data) });
      if (type === "project") {
        const savedSlug = result.item?.slug || parsed.data.slug;
        if (item?.slug && item.slug !== savedSlug) {
          notify(`Project updated. /product/${item.slug} now redirects to /product/${savedSlug}.`, "success");
        } else if (savedSlug !== parsed.data.slug) {
          notify(`Project saved with unique slug /product/${savedSlug}.`, "success");
        } else {
          notify(item ? "Project updated." : "Project created.", "success");
        }
      } else {
        notify(item ? "Product updated." : "Product created.", "success");
      }
      onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="admin-modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <form className="admin-modal admin-modal--wide" ref={modalRef} onSubmit={(event) => { event.preventDefault(); saveWithStatus(form.status); }} noValidate>
        <div className="admin-modal__heading"><div><span className="admin-eyebrow">{type === "project" ? "PROJECT CATALOG" : "PRODUCT CATALOG"}</span><h2>{item ? "Edit item" : "Add item"}</h2></div><button type="button" className="admin-icon-button" onClick={onClose} aria-label="Close">×</button></div>
        {error && <p className="admin-form-error" role="alert">{error}</p>}
        <div className="admin-form-grid">
          <label className={`admin-field${invalidField === "name" ? " is-field-error" : ""}`}><span>Name <span className="admin-req">*</span></span><input data-field="name" value={form.name} onChange={(event) => updateName(event.target.value)} /></label>
          <label className="admin-field"><span>Display name (short) <span className="admin-opt">(optional)</span></span><input maxLength="60" value={form.shortName || ""} onChange={(event) => update("shortName", event.target.value)} placeholder="Short card &amp; heading name" /><small>Leave empty to use the full name</small></label>
          <label className={`admin-field${invalidField === "slug" ? " is-field-error" : ""}`}><span>Slug <span className="admin-opt">(optional)</span></span><input data-field="slug" value={form.slug} onChange={(event) => updateSlug(event.target.value)} placeholder="Auto-generated from name" />{type === "project" && <small>Auto-generated from the title until edited. Changing it redirects the old project URL.</small>}</label>
          <label className={`admin-field${invalidField === "category" ? " is-field-error" : ""}`}><span>Category {form.status === "published" ? <span className="admin-req">*</span> : <span className="admin-opt">(required to publish)</span>}</span><select data-field="category" value={form.category} onChange={(event) => { update("category", event.target.value); update("subcategory", ""); }}><option value="">Select category</option>{parentCategories.map((category) => <option key={category._id} value={category._id}>{category.name}</option>)}</select></label>
          <label className="admin-field"><span>Subcategory <span className="admin-opt">(optional)</span></span><select data-field="subcategory" value={form.subcategory} disabled={!subcategoryOptions.length} onChange={(event) => update("subcategory", event.target.value)}><option value="">Select subcategory</option>{subcategoryOptions.map((category) => <option key={category._id} value={category._id}>{`${"— ".repeat(Math.max(0, getCategoryDepth(category, categories) - 1))}${category.name}`}</option>)}</select></label>
          <label className="admin-field"><span>Brand <span className="admin-opt">(optional)</span></span><input value={form.brand} onChange={(event) => update("brand", event.target.value)} /></label>
          {type === "product" && <>
            <label className={`admin-field${invalidField === "price" ? " is-field-error" : ""}`}><span>Price (₹) <span className="admin-req">*</span></span><input data-field="price" type="number" min="0" step="0.01" value={form.price} onChange={(event) => update("price", event.target.value)} /></label>
            <label className="admin-field"><span>MRP (₹) <span className="admin-opt">(optional)</span></span><input data-field="mrp" type="number" min="0" step="0.01" value={form.mrp} onChange={(event) => update("mrp", event.target.value)} /></label>
            <label className={`admin-field${invalidField === "stock" ? " is-field-error" : ""}`}><span>Stock <span className="admin-req">*</span></span><input data-field="stock" type="number" min="0" step="1" value={form.stock} onChange={(event) => update("stock", event.target.value)} /></label>
          </>}
          {type === "product" && <label className="admin-field"><span>SKU <span className="admin-opt">(optional)</span></span><input value={form.sku || ""} maxLength="100" onChange={(event) => update("sku", event.target.value)} /></label>}
          {type === "product" && <label className="admin-field"><span>Weight <span className="admin-opt">(optional)</span></span><input value={form.weight || ""} maxLength="80" placeholder="e.g. 120 g" onChange={(event) => update("weight", event.target.value)} /></label>}
          {type === "product" && <label className="admin-field"><span>Low stock threshold <span className="admin-opt">(optional)</span></span><input type="number" min="0" max="10000" step="1" value={form.lowStockThreshold} onChange={(event) => update("lowStockThreshold", event.target.value)} /><small>Alert when stock falls to this quantity or lower.</small></label>}
          <label className="admin-field"><span>Tags <span className="admin-opt">(optional)</span></span><input value={tagsInput} onChange={(event) => setTagsInput(event.target.value)} placeholder="esp32, wifi, iot" /></label>
          <label className="admin-field">Status<select value={form.status} onChange={(event) => update("status", event.target.value)}><option value="draft">Draft</option><option value="published">Published</option></select></label>
          {type === "project" && <>
            <label className="admin-field"><span>Level <span className="admin-opt">(optional)</span></span><select value={form.level} onChange={(event) => update("level", event.target.value)}><option value="">None</option><option>Beginner</option><option>Intermediate</option><option>Advanced</option></select></label>
            <label className="admin-field admin-field--full"><span>Included items <span className="admin-opt">(optional)</span></span><input value={includedInput} onChange={(event) => setIncludedInput(event.target.value)} placeholder="Hardware kit, code, PDF guide" /><small>Separate items with commas.</small></label>
            <div className={`admin-field admin-field--full${invalidField === "kitOptions" ? " is-field-error" : ""}`} data-field="kitOptions">
              <div className="admin-kit-options-heading"><strong>Kit options <span className="admin-opt">(optional on draft)</span></strong><span>1–6 options · enable at least one to publish</span></div>
              <div className="admin-kit-options">
                {form.kitOptions.map((option, index) => <section className="admin-kit-option" key={option._id || `kit-${index}`}>
                  <div className="admin-kit-option__heading">
                    <strong>Option {index + 1}</strong>
                    <div className="admin-kit-option__order">
                      <button type="button" onClick={() => moveKitOption(index, -1)} disabled={index === 0} aria-label={`Move option ${index + 1} up`}>↑</button>
                      <button type="button" onClick={() => moveKitOption(index, 1)} disabled={index === form.kitOptions.length - 1} aria-label={`Move option ${index + 1} down`}>↓</button>
                      <button type="button" onClick={() => update("kitOptions", form.kitOptions.filter((_, optionIndex) => optionIndex !== index))} disabled={form.kitOptions.length === 1}>Remove</button>
                    </div>
                  </div>
                  <div className="admin-form-grid">
                    <label className="admin-field">Name<input value={option.name} maxLength="100" onChange={(event) => updateKitOption(index, "name", event.target.value)} /></label>
                    <label className="admin-field">Short description<textarea rows="2" maxLength="300" value={option.description || ""} onChange={(event) => updateKitOption(index, "description", event.target.value)} /></label>
                    <label className="admin-field">Price (₹)<input type="number" min="0" step="0.01" value={option.price} onChange={(event) => updateKitOption(index, "price", event.target.value)} /></label>
                    <label className="admin-field">MRP (₹, optional)<input type="number" min="0" step="0.01" value={option.mrp ?? ""} onChange={(event) => updateKitOption(index, "mrp", event.target.value)} /></label>
                    <label className="admin-field">Stock<input value={option.stock ?? "Unlimited"} onChange={(event) => updateKitOption(index, "stock", event.target.value)} inputMode="numeric" placeholder="Unlimited" /><small>Enter a quantity or Unlimited.</small></label>
                    <label className="admin-field">SKU (optional)<input maxLength="100" value={option.sku || ""} onChange={(event) => updateKitOption(index, "sku", event.target.value)} /></label>
                    <label className="admin-field admin-field--full">Includes<textarea rows="3" value={Array.isArray(option.includes) ? option.includes.join("\n") : option.includes || ""} onChange={(event) => updateKitOption(index, "includes", event.target.value)} placeholder={"ESP32 board\nRelay module"} /><small>One item per line.</small></label>
                    <div className="admin-kit-option__flags admin-field--full">
                      <label className="admin-check"><input type="checkbox" checked={Boolean(option.enabled)} onChange={(event) => updateKitOption(index, "enabled", event.target.checked)} /> Enabled</label>
                      <label className="admin-check"><input type="radio" name="default-kit-option" checked={Boolean(option.isDefault)} disabled={!option.enabled} onChange={() => updateKitOption(index, "isDefault", true)} /> Default</label>
                      <label className="admin-check"><input type="radio" name="recommended-kit-option" checked={Boolean(option.recommended)} onChange={() => updateKitOption(index, "recommended", true)} /> Recommended</label>
                    </div>
                  </div>
                </section>)}
              </div>
              <button type="button" className="admin-button admin-button--secondary admin-kit-add" onClick={addKitOption} disabled={form.kitOptions.length >= 6}>+ Add kit option</button>
            </div>
          </>}
          <div className="admin-field admin-field--full"><span>Description <span className="admin-opt">(optional)</span></span><HugeRichTextEditor value={form.description || ""} onChange={(val) => update("description", val)} height={300} placeholder="Write product description…" autosaveId={`product-${item?._id || type}`} mediaFolder={type === "project" ? "Projects" : "Products"} /></div>
          <label className="admin-field admin-field--full"><span>Specifications <span className="admin-opt">(optional)</span></span><textarea rows="4" value={specsInput} onChange={(event) => setSpecsInput(event.target.value)} placeholder={"Operating Voltage (Logic Level): 5V\nFlash Memory: 4MB"} /><small>हर लाइन में एक specification लिखें</small></label>
          <div className="admin-field admin-field--full">
            <span className="admin-label">Images <span className="admin-opt">(optional · first image is main)</span></span>
            <div className="admin-upload-row">
              <label className="admin-upload-button">Upload new<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple disabled={busy} onChange={(event) => { uploadImages(event.target.files); event.currentTarget.value = ""; }} /></label>
              <button type="button" className="admin-button admin-button--secondary" disabled={busy} onClick={() => setMediaPickerOpen(true)}>Choose from Media</button>
              <small>Drag images to reorder. Max 5 MB each.</small>
            </div>
            {uploadProgress > 0 && (
              <div className="admin-media-progress" aria-label="Upload progress">
                <div className="admin-media-progress__bar" style={{ width: `${uploadProgress}%` }} />
              </div>
            )}
            <div className="admin-image-list">
              {form.images.map((image, index) => (
                <div
                  key={`${image}-${index}`}
                  className={`admin-image-item${dragImageIndex === index ? " is-dragging" : ""}`}
                  draggable
                  onDragStart={() => setDragImageIndex(index)}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={() => {
                    if (dragImageIndex !== null) moveProductImage(dragImageIndex, index);
                    setDragImageIndex(null);
                  }}
                  onDragEnd={() => setDragImageIndex(null)}
                >
                  <img src={image.startsWith("http") ? image : `https://images.unsplash.com/${image}?auto=format&fit=crop&w=120&q=80`} alt="" />
                  <span>{index === 0 && <em className="admin-main-badge">Main</em>} {image}</span>
                  <div className="admin-image-item__actions">
                    <button type="button" disabled={index === 0} onClick={() => moveProductImage(index, index - 1)} aria-label="Move image up">↑</button>
                    <button type="button" disabled={index === form.images.length - 1} onClick={() => moveProductImage(index, index + 1)} aria-label="Move image down">↓</button>
                    <button type="button" onClick={() => update("images", form.images.filter((_, imageIndex) => imageIndex !== index))} aria-label="Remove image">×</button>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <details className="admin-field admin-field--full admin-seo-details">
            <summary>SEO fields <span className="admin-opt">(optional)</span></summary>
            <div className="admin-form-grid" style={{ marginTop: 10 }}>
              <label className="admin-field"><span>Meta title <span className="admin-opt">(optional)</span></span><input maxLength="60" value={form.metaTitle || ""} onChange={(event) => update("metaTitle", event.target.value)} /></label>
              <label className="admin-field"><span>Focus keyword <span className="admin-opt">(optional)</span></span><input maxLength="100" value={form.focusKeyword || ""} onChange={(event) => update("focusKeyword", event.target.value)} /></label>
              <label className="admin-field admin-field--full"><span>Meta description <span className="admin-opt">(optional)</span></span><textarea rows="2" maxLength="160" value={form.metaDescription || ""} onChange={(event) => update("metaDescription", event.target.value)} /></label>
            </div>
          </details>
          <label className="admin-check"><input type="checkbox" checked={Boolean(form.featured)} onChange={(event) => update("featured", event.target.checked)} /> Feature on storefront</label>
        </div>
        <div className="admin-modal__actions">
          <button type="button" className="admin-button admin-button--secondary" onClick={onClose}>Cancel</button>
          <button type="button" className="admin-button admin-button--secondary" disabled={busy} onClick={() => saveWithStatus("draft")}>{busy ? "Saving…" : "Save draft"}</button>
          <button type="button" className="admin-button admin-button--primary" disabled={busy} onClick={() => saveWithStatus("published")}>{busy ? "Publishing…" : "Publish"}</button>
        </div>
      </form>
      <MediaPickerModal
        open={mediaPickerOpen}
        multiple
        defaultFolder={type === "project" ? "Projects" : "Products"}
        onClose={() => setMediaPickerOpen(false)}
        onSelect={(urls) => update("images", [...form.images, ...urls.filter((u) => !form.images.includes(u))].slice(0, 12))}
      />
    </div>
  );
}

function CategoryEditor({ item, initialParent, categories, onClose, onSaved, notify }) {
  const [form, setForm] = useState(() => ({
    ...emptyCategory(),
    ...item,
    parent: item ? getAdminCategoryParentId(item) || null : initialParent || null,
    categoryType: item
      ? getAdminCategoryParentId(item) ? "subcategory" : "main"
      : initialParent ? "subcategory" : "main",
    metaTitle: item?.metaTitle || "",
    metaDescription: item?.metaDescription || "",
  }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [mediaPickerOpen, setMediaPickerOpen] = useState(false);
  const parentOptions = getAdminCategoryParentOptions(categories, item);
  const hasSubcategories = Boolean(item && categories.some((category) => getAdminCategoryParentId(category) === String(item._id)));

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => ({ ...current, [field]: "" }));
  }

  function updateCategoryType(categoryType) {
    setForm((current) => ({
      ...current,
      categoryType,
      parent: categoryType === "main" ? null : current.parent,
    }));
    setFieldErrors((current) => ({ ...current, parent: "" }));
  }

  async function uploadCategoryImage(file) {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const url = await uploadImageToCloudinary(file, "Categories");
      update("image", url);
      notify("Category image uploaded.", "success");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function saveCategory(event) {
    event.preventDefault();
    const payload = {
      ...form,
      parent: form.parent || null,
      categoryType: form.categoryType,
      active: Boolean(form.active),
      status: form.active ? "published" : form.status || "published",
      slug: (form.slug || "").trim() || slugify(form.name),
    };
    const parsed = categorySchema.safeParse(payload);
    if (!parsed.success) {
      const nextErrors = {};
      parsed.error.issues.forEach((issue) => {
        const field = issue.path[0];
        if (field && !nextErrors[field]) nextErrors[field] = issue.message;
      });
      setFieldErrors(nextErrors);
      setError("Please correct the highlighted fields.");
      return;
    }
    setBusy(true);
    setError("");
    setFieldErrors({});
    try {
      await api(item ? `/api/admin/categories/${item._id}` : "/api/admin/categories", {
        method: item ? "PATCH" : "POST",
        body: JSON.stringify(parsed.data),
      });
      notify(item ? "Category updated." : "Category created.", "success");
      onSaved();
    } catch (err) {
      const message = err.message || "Category could not be saved.";
      const field = /slug/i.test(message)
        ? "slug"
        : /parent|subcategory|descendant|hierarchy/i.test(message) ? "parent" : "";
      if (field) {
        setFieldErrors((current) => ({ ...current, [field]: message }));
        setError("Please correct the highlighted fields.");
      } else {
        setError(message);
      }
    } finally {
      setBusy(false);
    }
  }

  const imageUrl = form.image?.startsWith("http")
    ? form.image
    : form.image ? `https://images.unsplash.com/${form.image}?auto=format&fit=crop&w=120&q=80` : "";

  return (
    <div className="admin-modal-backdrop admin-category-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && !busy && onClose()}>
      <form className="admin-modal admin-category-editor" onSubmit={saveCategory} noValidate>
        <div className="admin-modal__heading"><div><span className="admin-eyebrow">CATALOG STRUCTURE</span><h2>{item ? "Edit category" : form.categoryType === "subcategory" ? "Add subcategory" : "Add category"}</h2></div><button type="button" className="admin-icon-button" onClick={onClose} disabled={busy} aria-label="Close">×</button></div>
        {error && <p className="admin-form-error" role="alert">{error}</p>}
        <div className="admin-category-editor__body">
          <section className="admin-category-form-section">
            <h3>Basic</h3>
            <div className="admin-form-grid">
              <label className={`admin-field${fieldErrors.name ? " is-field-error" : ""}`}>
                <span>Name <span className="admin-req">*</span></span>
                <input value={form.name} aria-invalid={Boolean(fieldErrors.name)} aria-describedby={fieldErrors.name ? "category-name-error" : undefined} onChange={(event) => { update("name", event.target.value); if (!item) update("slug", slugify(event.target.value)); }} />
                {fieldErrors.name && <small id="category-name-error" className="admin-category-field-error">{fieldErrors.name}</small>}
              </label>
              <label className={`admin-field${fieldErrors.slug ? " is-field-error" : ""}`}>
                <span>Slug <span className="admin-opt">(optional)</span></span>
                <input value={form.slug} aria-invalid={Boolean(fieldErrors.slug)} aria-describedby={fieldErrors.slug ? "category-slug-error" : undefined} onChange={(event) => update("slug", slugify(event.target.value))} placeholder="Auto-generated from name" />
                {fieldErrors.slug && <small id="category-slug-error" className="admin-category-field-error">{fieldErrors.slug}</small>}
              </label>
            </div>
            <label className="admin-check"><input type="checkbox" checked={Boolean(form.active)} onChange={(event) => update("active", event.target.checked)} /> Active on storefront</label>
          </section>
          <section className="admin-category-form-section">
            <h3>Parent &amp; image</h3>
            <div className="admin-category-type-field">
              <span className="admin-category-type-label">Category type</span>
              <div className="admin-category-type-toggle" role="group" aria-label="Category type">
                <button type="button" aria-pressed={form.categoryType === "main"} className={form.categoryType === "main" ? "is-selected" : ""} onClick={() => updateCategoryType("main")}>Main category</button>
                <button type="button" aria-pressed={form.categoryType === "subcategory"} className={form.categoryType === "subcategory" ? "is-selected" : ""} disabled={hasSubcategories} onClick={() => updateCategoryType("subcategory")}>Subcategory</button>
              </div>
              {hasSubcategories && <small className="admin-category-type-note">This category has subcategories, so it must stay a main category.</small>}
            </div>
            <div className="admin-category-type-info" role="status">
              <span aria-hidden="true">i</span>
              <p>{form.categoryType === "subcategory"
                ? "Subcategories live inside a main category. Choose the parent below. Products can then be filed under both."
                : "Main categories appear at the top level of your catalog and can contain subcategories."}</p>
            </div>
            {form.categoryType === "subcategory" && <label className={`admin-field${fieldErrors.parent ? " is-field-error" : ""}`}>
              <span>Parent category <span className="admin-req">*</span></span>
              <select value={form.parent ?? ""} aria-invalid={Boolean(fieldErrors.parent)} aria-describedby={fieldErrors.parent ? "category-parent-error" : undefined} onChange={(event) => update("parent", event.target.value || null)}>
                <option value="">Choose a main category</option>
                {parentOptions.map((category) => <option key={category._id} value={category._id}>{category.name}</option>)}
              </select>
              {fieldErrors.parent && <small id="category-parent-error" className="admin-category-field-error">{fieldErrors.parent}</small>}
            </label>}
            <div className={`admin-field${fieldErrors.image ? " is-field-error" : ""}`}>
              <span>Image <span className="admin-opt">(optional)</span></span>
              <input value={form.image || ""} aria-invalid={Boolean(fieldErrors.image)} onChange={(event) => update("image", event.target.value)} placeholder="Image URL or media ID" />
              {fieldErrors.image && <small className="admin-category-field-error">{fieldErrors.image}</small>}
              <div className="admin-upload-row" style={{ marginTop: 6 }}>
                <label className="admin-upload-button">Upload new<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" disabled={busy} onChange={(event) => { event.target.files?.[0] && uploadCategoryImage(event.target.files[0]); event.currentTarget.value = ""; }} /></label>
                <button type="button" className="admin-button admin-button--secondary" disabled={busy} onClick={() => setMediaPickerOpen(true)}>Choose from Media</button>
              </div>
              {imageUrl && <div className="admin-category-image-preview"><img src={imageUrl} alt="Category preview" /><span>{form.image}</span><button type="button" onClick={() => update("image", "")} aria-label="Remove image">Remove</button></div>}
            </div>
          </section>
          <section className="admin-category-form-section">
            <h3>SEO &amp; description</h3>
            <div className={`admin-field${fieldErrors.description ? " is-field-error" : ""}`}>
              <span>Description <span className="admin-opt">(optional)</span></span>
              <HugeRichTextEditor value={form.description || ""} onChange={(val) => update("description", val)} height={260} placeholder="Write category description…" autosaveId={`category-${item?._id || "new"}`} mediaFolder="Categories" />
              {fieldErrors.description && <small className="admin-category-field-error">{fieldErrors.description}</small>}
            </div>
            <div className="admin-form-grid">
              <label className={`admin-field${fieldErrors.metaTitle ? " is-field-error" : ""}`}>
                <span>Meta title <span className="admin-opt">(optional)</span></span>
                <input maxLength="60" value={form.metaTitle || ""} aria-invalid={Boolean(fieldErrors.metaTitle)} onChange={(event) => update("metaTitle", event.target.value)} />
                {fieldErrors.metaTitle && <small className="admin-category-field-error">{fieldErrors.metaTitle}</small>}
              </label>
              <label className={`admin-field${fieldErrors.metaDescription ? " is-field-error" : ""}`}>
                <span>Meta description <span className="admin-opt">(optional)</span></span>
                <textarea rows="2" maxLength="160" value={form.metaDescription || ""} aria-invalid={Boolean(fieldErrors.metaDescription)} onChange={(event) => update("metaDescription", event.target.value)} />
                {fieldErrors.metaDescription && <small className="admin-category-field-error">{fieldErrors.metaDescription}</small>}
              </label>
            </div>
          </section>
        </div>
        <div className="admin-modal__actions admin-category-editor__actions">
          <button type="button" className="admin-button admin-button--secondary" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" className="admin-button admin-button--primary" disabled={busy}>{busy ? "Saving…" : "Save category"}</button>
        </div>
      </form>
      <MediaPickerModal
        open={mediaPickerOpen}
        multiple={false}
        defaultFolder="Categories"
        onClose={() => setMediaPickerOpen(false)}
        onSelect={(urls) => urls[0] && update("image", urls[0])}
      />
    </div>
  );
}

const articleLanguages = [
  ["arduino", "Arduino"],
  ["python", "Python"],
  ["cpp", "C++"],
  ["javascript", "JavaScript"],
  ["html", "HTML"],
];
const formatOptions = [
  ["<p>", "Paragraph"],
  ["<h1>", "Heading 1"],
  ["<h2>", "Heading 2"],
  ["<h3>", "Heading 3"],
  ["<h4>", "Heading 4"],
  ["<h5>", "Heading 5"],
  ["<h6>", "Heading 6"],
];
const inlineToolbar = [
  ["bold", "Bold", "bold"],
  ["italic", "Italic", "italic"],
  ["underline", "Underline", "underline"],
  ["insertUnorderedList", "Bulleted list", "list"],
  ["formatBlock", "Block quote", "quote", "<blockquote>"],
];

function RichTextEditor({ initialContent, onChange, onUploadingChange }) {
  const editorRef = useRef(null);
  const fileInputRef = useRef(null);
  const savedRange = useRef(null);
  const activeTableRef = useRef(null);
  const [activeWidget, setActiveWidget] = useState("");
  const [codeLanguage, setCodeLanguage] = useState("arduino");
  const [codeSnippet, setCodeSnippet] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [imageAlt, setImageAlt] = useState("");
  const [tableRows, setTableRows] = useState(3);
  const [tableColumns, setTableColumns] = useState(3);
  const [tableHeader, setTableHeader] = useState(true);
  const [tableSelected, setTableSelected] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [mediaPickerOpen, setMediaPickerOpen] = useState(false);
  const [editorError, setEditorError] = useState("");
  const [characterCount, setCharacterCount] = useState(0);

  useEffect(() => {
    if (!editorRef.current) return;
    editorRef.current.innerHTML = initialContent || "";
    setCharacterCount(editorRef.current.innerText.length);
  }, []);

  function rememberSelection(event) {
    event.preventDefault();
    saveCurrentSelection();
  }

  function saveCurrentSelection() {
    const selection = window.getSelection();
    if (selection?.rangeCount && editorRef.current?.contains(selection.anchorNode)) {
      savedRange.current = selection.getRangeAt(0).cloneRange();
      const anchor = selection.anchorNode.nodeType === Node.ELEMENT_NODE
        ? selection.anchorNode
        : selection.anchorNode.parentElement;
      activeTableRef.current = anchor?.closest("td, th")?.closest("table") || null;
      setTableSelected(Boolean(activeTableRef.current));
    }
  }

  function restoreSelection() {
    const selection = window.getSelection();
    const editor = editorRef.current;
    if (!selection || !editor) return false;
    editor.focus();
    selection.removeAllRanges();
    if (savedRange.current && editor.contains(savedRange.current.startContainer)) {
      selection.addRange(savedRange.current);
      return true;
    }
    const range = document.createRange();
    range.selectNodeContents(editor);
    range.collapse(false);
    selection.addRange(range);
    savedRange.current = range.cloneRange();
    return true;
  }

  function publishEditorChange() {
    if (!editorRef.current) return;
    setCharacterCount(editorRef.current.innerText.length);
    onChange(editorRef.current.innerHTML || "");
    saveCurrentSelection();
  }

  function runCommand(command, value) {
    if (!restoreSelection()) return;
    if (command === "inlineCode") {
      const selection = window.getSelection();
      const range = selection?.rangeCount ? selection.getRangeAt(0) : null;
      if (range && !range.collapsed) {
        const code = document.createElement("code");
        code.append(range.extractContents());
        range.insertNode(code);
        range.setStartAfter(code);
        range.collapse(true);
        selection.removeAllRanges();
        selection.addRange(range);
      } else {
        document.execCommand("insertHTML", false, "<code>code</code>");
      }
    } else {
      document.execCommand(command, false, value);
    }
    publishEditorChange();
    editorRef.current?.focus();
  }

  function insertHtml(html) {
    if (!restoreSelection()) return;
    document.execCommand("insertHTML", false, html);
    publishEditorChange();
    editorRef.current?.focus();
  }

  function openWidget(name) {
    saveCurrentSelection();
    setEditorError("");
    setActiveWidget((current) => current === name ? "" : name);
  }

  function focusTableCell(cell) {
    if (!cell || !editorRef.current) return;
    editorRef.current.focus();
    const range = document.createRange();
    range.selectNodeContents(cell);
    range.collapse(true);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
    savedRange.current = range.cloneRange();
  }

  function insertCodeBlock(event) {
    event.preventDefault();
    if (!codeSnippet.trim()) return;
    const [language, languageLabel] = articleLanguages.find(([value]) => value === codeLanguage) || articleLanguages[0];
    const block = document.createElement("div");
    block.className = "article-code-block";
    const header = document.createElement("div");
    header.className = "article-code-block__header";
    const label = document.createElement("span");
    label.className = "article-code-block__language";
    label.textContent = languageLabel;
    const copyButton = document.createElement("button");
    copyButton.type = "button";
    copyButton.className = "article-code-block__copy";
    copyButton.textContent = "Copy";
    header.append(label, copyButton);
    const code = document.createElement("code");
    code.className = `language-${language}`;
    code.textContent = codeSnippet;
    const pre = document.createElement("pre");
    pre.append(code);
    block.append(header, pre);
    insertHtml(`${block.outerHTML}<p><br></p>`);
    setCodeSnippet("");
    setActiveWidget("");
  }

  function applyLink(event) {
    event.preventDefault();
    const value = linkUrl.trim();
    if (!value) return;
    let parsed;
    try {
      parsed = new URL(value, window.location.href);
    } catch {
      setEditorError("Enter a valid link address.");
      return;
    }
    if (!["http:", "https:", "mailto:"].includes(parsed.protocol)) {
      setEditorError("Links must use http, https, or mailto.");
      return;
    }
    if (!restoreSelection()) return;
    const selection = window.getSelection();
    if (selection?.isCollapsed) {
      const anchor = document.createElement("a");
      anchor.href = value;
      anchor.textContent = value;
      insertHtml(anchor.outerHTML);
    } else {
      document.execCommand("createLink", false, value);
      publishEditorChange();
    }
    setLinkUrl("");
    setActiveWidget("");
    setEditorError("");
  }

  function insertImage(source, alt) {
    const image = document.createElement("img");
    image.src = source;
    image.alt = alt;
    insertHtml(`${image.outerHTML}<p><br></p>`);
  }

  function applyImageUrl(event) {
    event.preventDefault();
    let parsed;
    try {
      parsed = new URL(imageUrl.trim());
    } catch {
      setEditorError("Enter a valid image URL.");
      return;
    }
    if (!["http:", "https:"].includes(parsed.protocol)) {
      setEditorError("Image URLs must use http or https.");
      return;
    }
    insertImage(parsed.href, imageAlt.trim());
    setImageUrl("");
    setImageAlt("");
    setActiveWidget("");
    setEditorError("");
  }

  async function uploadInlineImage(event) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setEditorError("Choose an image file.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setEditorError("Images must be 10 MB or smaller.");
      return;
    }
    setUploadingImage(true);
    onUploadingChange(true);
    setEditorError("");
    try {
      const source = await uploadImageToCloudinary(file, "Blogs");
      insertImage(source, file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " "));
      setActiveWidget("");
    } catch (error) {
      setEditorError(error.message);
    } finally {
      setUploadingImage(false);
      onUploadingChange(false);
      editorRef.current?.focus();
    }
  }

  function insertTable(event) {
    event.preventDefault();
    const table = document.createElement("table");
    if (tableHeader) {
      const head = table.createTHead();
      const row = head.insertRow();
      for (let column = 0; column < tableColumns; column += 1) {
        const cell = document.createElement("th");
        cell.textContent = "Heading";
        row.append(cell);
      }
    }
    const body = table.createTBody();
    const bodyRows = Math.max(0, tableRows - (tableHeader ? 1 : 0));
    for (let rowIndex = 0; rowIndex < bodyRows; rowIndex += 1) {
      const row = body.insertRow();
      for (let column = 0; column < tableColumns; column += 1) row.insertCell().textContent = "Cell";
    }
    insertHtml(`${table.outerHTML}<p><br></p>`);
    setActiveWidget("");
  }

  function updateTable(action) {
    const table = activeTableRef.current;
    if (!table || !editorRef.current) return;
    const anchor = savedRange.current?.startContainer;
    const anchorElement = anchor?.nodeType === Node.ELEMENT_NODE ? anchor : anchor?.parentElement;
    const selectedCell = anchorElement?.closest("td, th");
    const selectedRow = selectedCell?.closest("tr");
    const rows = Array.from(table.rows);
    const columns = Math.max(0, ...rows.map((row) => row.cells.length));

    if (action === "add-row") {
      const body = table.tBodies[0] || table.createTBody();
      const insertAt = selectedRow?.parentElement === body
        ? Array.from(body.rows).indexOf(selectedRow) + 1
        : 0;
      const newRow = body.insertRow(insertAt);
      for (let column = 0; column < Math.max(columns, 1); column += 1) newRow.insertCell();
      focusTableCell(newRow.cells[0]);
    } else if (action === "remove-row") {
      if (rows.length <= 1) return;
      const rowToRemove = selectedRow && table.contains(selectedRow) ? selectedRow : rows[rows.length - 1];
      const rowIndex = rows.indexOf(rowToRemove);
      rowToRemove.remove();
      const remainingRow = table.rows[Math.min(rowIndex, table.rows.length - 1)];
      focusTableCell(remainingRow?.cells[0]);
    } else if (action === "add-column") {
      let firstAddedCell = null;
      rows.forEach((row) => {
        const cell = document.createElement(row.parentElement.tagName === "THEAD" ? "th" : "td");
        cell.textContent = row.parentElement.tagName === "THEAD" ? "Heading" : "Cell";
        row.append(cell);
        if (!firstAddedCell) firstAddedCell = cell;
      });
      focusTableCell(firstAddedCell);
    } else if (action === "remove-column") {
      if (columns <= 1) return;
      const columnIndex = selectedCell?.cellIndex ?? columns - 1;
      let nextCell = null;
      rows.forEach((row) => {
        const cell = row.cells[columnIndex];
        if (cell) {
          if (!nextCell) nextCell = row.cells[columnIndex + 1] || row.cells[columnIndex - 1];
          cell.remove();
        }
      });
      focusTableCell(nextCell);
    }
    activeTableRef.current = table;
    setTableSelected(table.rows.length > 0);
    publishEditorChange();
  }

  async function copyInsertedCode(event) {
    const button = event.target.closest(".article-code-block__copy");
    if (!button || !editorRef.current?.contains(button)) return;
    event.preventDefault();
    const code = button.closest(".article-code-block")?.querySelector("pre code");
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code.textContent || "");
      button.classList.add("is-copied");
      window.setTimeout(() => button.classList.remove("is-copied"), 1400);
    } catch {
      setEditorError("Could not copy the code block. Check clipboard permissions and try again.");
    }
  }

  function handleEditorInput(event) {
    setCharacterCount(event.currentTarget.innerText.length);
    onChange(event.currentTarget.innerHTML);
    saveCurrentSelection();
  }

  return (
    <div className="article-rich-editor">
      <div className="article-editor-toolbar" role="toolbar" aria-label="Article formatting">
        <label className="article-editor-format">
          <select aria-label="Block format" defaultValue="<p>" onMouseDown={saveCurrentSelection} onChange={(event) => runCommand("formatBlock", event.target.value)}>
            {formatOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <span className="article-editor-toolbar__divider" aria-hidden="true" />
        {inlineToolbar.map(([command, label, icon, value]) => (
          <button key={command} type="button" title={label} aria-label={label} onMouseDown={rememberSelection} onClick={() => runCommand(command, value)}>
            <LineIcon name={icon} />
          </button>
        ))}
        <button type="button" title="Insert or edit link" aria-label="Insert or edit link" onMouseDown={rememberSelection} onClick={() => openWidget("link")}><LineIcon name="link" /></button>
        <button type="button" className={activeWidget === "image" ? "is-selected" : ""} title="Insert image" aria-label="Insert image" aria-expanded={activeWidget === "image"} onMouseDown={rememberSelection} onClick={() => openWidget("image")}><LineIcon name="image" /></button>
        <input ref={fileInputRef} className="article-editor-file-input" type="file" accept="image/*" aria-label="Choose image to upload" onChange={uploadInlineImage} />
        <button type="button" className={`article-editor-toolbar__featured${activeWidget === "table" ? " is-selected" : ""}`} title="Create or edit a table" aria-label="Create or edit a table" aria-expanded={activeWidget === "table"} onMouseDown={rememberSelection} onClick={() => openWidget("table")}><LineIcon name="table" /><span>Table</span></button>
        <button type="button" className={`article-editor-toolbar__featured${activeWidget === "code" ? " is-selected" : ""}`} title="Insert a code block" aria-label="Insert a code block" aria-expanded={activeWidget === "code"} onMouseDown={rememberSelection} onClick={() => openWidget("code")}><LineIcon name="code" /><span>Code</span></button>
        <button type="button" title="Insert a divider" aria-label="Insert a divider" onMouseDown={rememberSelection} onClick={() => runCommand("insertHorizontalRule")}><LineIcon name="divider" /></button>
      </div>
      {activeWidget === "code" && (
        <div className="article-insert-widget">
          <label className="admin-field">Language
            <select value={codeLanguage} onChange={(event) => setCodeLanguage(event.target.value)}>
              {articleLanguages.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className="admin-field">Code snippet<textarea rows="5" value={codeSnippet} onChange={(event) => setCodeSnippet(event.target.value)} placeholder={"function hello() {\n  console.log('Hello, world!');\n}"} /></label>
          <button type="button" className="admin-button admin-button--primary" disabled={!codeSnippet.trim()} onClick={insertCodeBlock}>Insert code block</button>
        </div>
      )}
      {activeWidget === "link" && (
        <div className="article-insert-widget article-insert-widget--inline">
          <label className="admin-field">Link address<input type="url" value={linkUrl} onChange={(event) => setLinkUrl(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") applyLink(event); }} placeholder="https://example.com" required /></label>
          <button type="button" className="admin-button admin-button--primary" onClick={applyLink}>Apply link</button>
          <button type="button" className="admin-button admin-button--secondary" onMouseDown={rememberSelection} onClick={() => { runCommand("unlink"); setActiveWidget(""); }}>Remove link</button>
        </div>
      )}
      {activeWidget === "image" && (
        <div className="article-insert-widget article-insert-widget--inline">
          <label className="admin-field">Image URL<input type="url" value={imageUrl} onChange={(event) => setImageUrl(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") applyImageUrl(event); }} placeholder="https://…" required /></label>
          <label className="admin-field">Alternative text<input value={imageAlt} onChange={(event) => setImageAlt(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") applyImageUrl(event); }} placeholder="Describe the image" /></label>
          <button type="button" className="admin-button admin-button--secondary" disabled={uploadingImage} onMouseDown={rememberSelection} onClick={() => fileInputRef.current?.click()}>{uploadingImage ? "Uploading…" : "Upload new"}</button>
          <button type="button" className="admin-button admin-button--secondary" disabled={uploadingImage} onMouseDown={rememberSelection} onClick={() => setMediaPickerOpen(true)}>Choose from Media</button>
          <button type="button" className="admin-button admin-button--primary" onClick={applyImageUrl}>Insert image</button>
        </div>
      )}
      <MediaPickerModal
        open={mediaPickerOpen}
        multiple={false}
        defaultFolder="Blogs"
        onClose={() => setMediaPickerOpen(false)}
        onSelect={(urls, pickedItems) => {
          if (!urls[0]) return;
          insertImage(urls[0], pickedItems?.[0]?.alt || pickedItems?.[0]?.name || imageAlt || "");
          setActiveWidget("");
        }}
      />
      {activeWidget === "table" && (
        <div className="article-insert-widget article-insert-widget--inline">
          <label className="admin-field">Rows<input type="number" min="1" max="20" value={tableRows} onChange={(event) => setTableRows(Math.min(20, Math.max(1, Number(event.target.value))))} onKeyDown={(event) => { if (event.key === "Enter") insertTable(event); }} /></label>
          <label className="admin-field">Columns<input type="number" min="1" max="10" value={tableColumns} onChange={(event) => setTableColumns(Math.min(10, Math.max(1, Number(event.target.value))))} onKeyDown={(event) => { if (event.key === "Enter") insertTable(event); }} /></label>
          <label className="article-editor-check"><input type="checkbox" checked={tableHeader} onChange={(event) => setTableHeader(event.target.checked)} /> First row is a header</label>
          <button type="button" className="admin-button admin-button--primary" onClick={insertTable}>Insert table</button>
          {tableSelected && <div className="article-table-controls" aria-label="Edit selected table">
            <span>Selected table</span>
            <button type="button" onMouseDown={rememberSelection} onClick={() => updateTable("add-row")}>＋ Row</button>
            <button type="button" disabled={activeTableRef.current?.rows.length <= 1} onMouseDown={rememberSelection} onClick={() => updateTable("remove-row")}>− Row</button>
            <button type="button" onMouseDown={rememberSelection} onClick={() => updateTable("add-column")}>＋ Column</button>
            <button type="button" disabled={Math.min(...Array.from(activeTableRef.current?.rows || [], (row) => row.cells.length)) <= 1} onMouseDown={rememberSelection} onClick={() => updateTable("remove-column")}>− Column</button>
          </div>}
        </div>
      )}
      {editorError && <p className="article-editor-error" role="alert">{editorError}</p>}
      <div
        ref={editorRef}
        className="article-rich-editor__canvas"
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-label="Article content"
        aria-multiline="true"
        data-placeholder="Start writing your article…"
        onInput={handleEditorInput}
        onKeyUp={saveCurrentSelection}
        onMouseUp={saveCurrentSelection}
        onBlur={saveCurrentSelection}
        onPaste={(event) => {
          event.preventDefault();
          document.execCommand("insertText", false, event.clipboardData.getData("text/plain"));
          publishEditorChange();
        }}
        onClick={copyInsertedCode}
      />
      <div className="article-editor-footer"><span>Formatting is preserved in the published article.</span><span>{characterCount} characters</span></div>
    </div>
  );
}

export function AdminArticleEditor({ id = null }) {
  const router = useRouter();
  const coverInputRef = useRef(null);
  const [articleId, setArticleId] = useState(id);
  const [form, setForm] = useState(emptyArticle());
  const [loading, setLoading] = useState(Boolean(articleId));
  const [busy, setBusy] = useState(false);
  const [coverUploading, setCoverUploading] = useState(false);
  const [inlineImageUploading, setInlineImageUploading] = useState(false);
  const [coverError, setCoverError] = useState("");
  const [showCoverUrl, setShowCoverUrl] = useState(false);
  const [coverPickerOpen, setCoverPickerOpen] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [editorKey, setEditorKey] = useState(0);

  useEffect(() => {
    if (!articleId) return;
    let active = true;
    api(`/api/admin/articles/${articleId}`)
      .then(({ item }) => {
        if (!active) return;
        setForm({ ...emptyArticle(), ...item });
        setEditorKey((key) => key + 1);
        setDirty(false);
      })
      .catch((err) => { if (active) setError(err.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [articleId]);

  useEffect(() => {
    const warnBeforeLeave = (event) => {
      if (!dirty) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warnBeforeLeave);
    return () => window.removeEventListener("beforeunload", warnBeforeLeave);
  }, [dirty]);

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
    setDirty(true);
    setMessage("");
  }

  async function uploadCoverImage(event) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setCoverError("Choose an image file.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setCoverError("Images must be 10 MB or smaller.");
      return;
    }
    setCoverUploading(true);
    setCoverError("");
    try {
      update("coverImage", await uploadImageToCloudinary(file, "Blogs"));
      setShowCoverUrl(false);
    } catch (uploadError) {
      setCoverError(uploadError.message);
    } finally {
      setCoverUploading(false);
    }
  }

  async function save(status) {
    const nextForm = {
      ...form,
      status,
      slug: (form.slug || "").trim() || slugify(form.title),
    };
    const parsed = articleSchema.safeParse(nextForm);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || "Please correct the highlighted article details.");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await api(articleId ? `/api/admin/articles/${articleId}` : "/api/admin/articles", {
        method: articleId ? "PATCH" : "POST",
        body: JSON.stringify(parsed.data),
      });
      setForm({ ...emptyArticle(), ...result.item });
      setDirty(false);
      setMessage(status === "published" ? "Article published successfully." : "Draft saved successfully.");
      if (!articleId) {
        setArticleId(result.item._id);
        router.replace(`/admin/articles/${result.item._id}/edit`);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const plainContent = form.content.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  const wordCount = plainContent ? plainContent.split(" ").length : 0;
  const keyword = form.focusKeyword.trim().toLowerCase();
  const searchTitle = (form.metaTitle || form.title).toLowerCase();
  const seoChecks = [
    { label: "Focus keyword appears in title", passed: Boolean(keyword && searchTitle.includes(keyword)) },
    { label: "Meta description is 120–160 characters", passed: form.metaDescription.length >= 120 && form.metaDescription.length <= 160 },
    { label: "Article has at least 300 words", passed: wordCount >= 300 },
    { label: "Cover image has descriptive alt text", passed: Boolean(form.coverImage && form.coverImageAlt.trim()) },
  ];
  const seoScore = Math.round((seoChecks.filter((check) => check.passed).length / seoChecks.length) * 100);

  if (loading) return <div className="admin-loading"><span className="admin-spinner" /> Loading article…</div>;

  return (
    <form className="article-writing-page" onSubmit={(event) => { event.preventDefault(); save("published"); }}>
      <div className="article-writing-header">
        <div>
          <span className="admin-eyebrow">BLOGS &amp; TUTORIALS</span>
          <h2>{articleId ? "Edit article" : "Write an article"}</h2>
        </div>
        <div className="article-writing-actions">
          <button type="button" className="admin-button admin-button--secondary" disabled={busy || coverUploading || inlineImageUploading} onClick={() => save("draft")}>{busy ? "Saving…" : "Save draft"}</button>
          <button type="submit" className="admin-button admin-button--primary" disabled={busy || coverUploading || inlineImageUploading}>{busy ? "Publishing…" : "Publish"}</button>
        </div>
      </div>
      {error && <p className="admin-form-error" role="alert">{error}</p>}
      {message && <p className="admin-notice article-editor-success" role="status">{message}</p>}
      <div className="article-writing-layout">
        <div className="article-writing-main">
          <section className="admin-panel article-editor-card">
            <label className="article-title-label">
              <input className="article-title-input" aria-label="Article title" placeholder="Article title" value={form.title} onChange={(event) => {
                const title = event.target.value;
                setForm((current) => ({
                  ...current,
                  title,
                  slug: !articleId && (!current.slug || current.slug === slugify(current.title)) ? slugify(title) : current.slug,
                }));
                setDirty(true);
              }} required />
            </label>
            <HugeRichTextEditor
              key={editorKey}
              value={form.content || ""}
              onChange={(content) => update("content", content)}
              height={460}
              placeholder="Write your article or tutorial…"
              autosaveId={`article-${articleId || "new"}`}
              mediaFolder="Blogs"
            />
            <details className="article-editor-details">
              <summary>Excerpt and publishing details</summary>
              <div className="article-editor-details__fields">
                <label className="admin-field"><span>Excerpt <span className="admin-opt">(optional)</span></span>
                  <textarea rows="3" maxLength="600" value={form.excerpt} onChange={(event) => update("excerpt", event.target.value)} placeholder="A short summary shown on article cards." />
                  <small>{form.excerpt.length}/600 characters</small>
                </label>
                <label className="admin-field"><span>Author <span className="admin-opt">(optional)</span></span>
                  <input value={form.author} onChange={(event) => update("author", event.target.value)} placeholder="Mitra Shop" />
                </label>
              </div>
            </details>
          </section>
          <details className="admin-panel article-seo-card">
            <summary>SEO <span className="admin-opt">(optional)</span></summary>
            <div className="article-seo-card__body">
              <label className="admin-field"><span>URL slug <span className="admin-opt">(optional)</span></span>
                <div className="article-slug-field"><span>/blog/</span><input value={form.slug} onChange={(event) => update("slug", slugify(event.target.value))} placeholder="Auto-generated from title" /></div>
              </label>
              <label className="admin-field">Meta title
                <input maxLength="60" value={form.metaTitle} onChange={(event) => update("metaTitle", event.target.value)} placeholder={form.title || "Article title for search results"} />
                <small>{form.metaTitle.length}/60 characters</small>
              </label>
              <label className="admin-field">Meta description
                <textarea rows="3" maxLength="160" value={form.metaDescription} onChange={(event) => update("metaDescription", event.target.value)} placeholder="Write a concise search result description." />
                <small>{form.metaDescription.length}/160 characters</small>
              </label>
              <label className="admin-field">Focus keyword
                <input maxLength="100" value={form.focusKeyword} onChange={(event) => update("focusKeyword", event.target.value)} placeholder="e.g. beginner electronics kit" />
              </label>
              <label className="admin-field">Share image URL
                <input type="url" maxLength="2048" value={form.shareImage} onChange={(event) => update("shareImage", event.target.value)} placeholder={form.coverImage || "https://…"} />
              </label>
              <section className="article-seo-preview" aria-label="Google search preview">
                <span>Google search preview</span>
                <strong>{form.metaTitle || form.title || "Article title"}</strong>
                <small>Mitra Shop › blog › {form.slug || "article-slug"}</small>
                <p>{form.metaDescription || form.excerpt || "Your article description will appear here in search results."}</p>
              </section>
              <div className="article-seo-score">
                <div><strong>SEO score</strong><span>{seoScore}/100</span></div>
                <ul>{seoChecks.map((check) => <li key={check.label} className={check.passed ? "is-passed" : ""}>{check.passed ? "✓" : "○"} {check.label}</li>)}</ul>
              </div>
            </div>
          </details>
        </div>
        <aside className="article-writing-sidebar">
          <section className="admin-panel article-sidebar-card">
            <h3>Status</h3>
            <label className="admin-field">
              <select aria-label="Article status" value={form.status} onChange={(event) => update("status", event.target.value)}><option value="draft">Draft</option><option value="published">Published</option></select>
            </label>
          </section>
          <section className="admin-panel article-sidebar-card">
            <h3>Category</h3>
            <label className="admin-field">
              <select aria-label="Article category" value={form.type} onChange={(event) => update("type", event.target.value)}><option value="blog">Blog</option><option value="tutorial">Tutorial</option></select>
            </label>
          </section>
          <section className="admin-panel article-sidebar-card article-cover-card">
            <h3>Cover image</h3>
            <input ref={coverInputRef} className="article-cover-file-input" type="file" accept="image/*" aria-label="Choose cover image" disabled={coverUploading} onChange={uploadCoverImage} />
            {form.coverImage ? (
              <div className="article-cover-preview-wrap">
                <img className="article-cover-preview" src={form.coverImage} alt="Cover preview" />
                <div className="article-cover-actions">
                  <button type="button" onClick={() => coverInputRef.current?.click()} disabled={coverUploading}>{coverUploading ? "Uploading…" : "Upload new"}</button>
                  <button type="button" onClick={() => setCoverPickerOpen(true)} disabled={coverUploading}>Choose from Media</button>
                  <button type="button" onClick={() => update("coverImage", "")}>Remove</button>
                </div>
              </div>
            ) : (
              <div className="admin-upload-row" style={{ marginBottom: 8 }}>
                <button type="button" className="admin-button admin-button--secondary" onClick={() => coverInputRef.current?.click()} disabled={coverUploading}>
                  {coverUploading ? "Uploading…" : "Upload new"}
                </button>
                <button type="button" className="admin-button admin-button--secondary" onClick={() => setCoverPickerOpen(true)} disabled={coverUploading}>
                  Choose from Media
                </button>
              </div>
            )}
            <MediaPickerModal
              open={coverPickerOpen}
              multiple={false}
              defaultFolder="Blogs"
              onClose={() => setCoverPickerOpen(false)}
              onSelect={(urls, pickedItems) => {
                if (!urls[0]) return;
                update("coverImage", urls[0]);
                if (!form.coverImageAlt && pickedItems?.[0]?.alt) update("coverImageAlt", pickedItems[0].alt);
                setShowCoverUrl(false);
              }}
            />
            <button type="button" className="article-cover-url-toggle" onClick={() => setShowCoverUrl((shown) => !shown)}>{showCoverUrl ? "Hide image URL" : "Use image URL instead"}</button>
            {showCoverUrl && <label className="admin-field article-cover-url-field">Image URL
              <input type="url" value={form.coverImage} onChange={(event) => update("coverImage", event.target.value)} placeholder="https://…" />
            </label>}
            <label className="admin-field article-cover-alt-field">Image alt text
              <input maxLength="200" value={form.coverImageAlt} onChange={(event) => update("coverImageAlt", event.target.value)} placeholder="Describe the cover image" />
            </label>
            {coverError && <p className="article-cover-error" role="alert">{coverError}</p>}
          </section>
        </aside>
      </div>
    </form>
  );
}

function ProductsPage({ type, notify }) {
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editor, setEditor] = useState(undefined);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [subcategory, setSubcategory] = useState("");
  const [status, setStatus] = useState("");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [bulkImportOpen, setBulkImportOpen] = useState(false);
  const [importExportOpen, setImportExportOpen] = useState(false);
  const [exportScope, setExportScope] = useState("filtered");
  const [exporting, setExporting] = useState(false);
  const [confirmState, setConfirmState] = useState(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const importExportRef = useRef(null);
  const title = type === "project" ? "Ready-made projects" : "Products";

  async function load() {
    setLoading(true); setError("");
    try {
      const query = new URLSearchParams({ page: String(page), limit: "10", type, search, ...(category ? { category } : {}), ...(subcategory ? { subcategory } : {}), ...(status ? { status } : {}), ...(type === "product" && sort !== "newest" ? { sort } : {}) });
      const [productResult, categoryResult] = await Promise.all([
        api(`/api/admin/products?${query}`),
        api("/api/admin/categories"),
      ]);
      setItems(productResult.items); setPages(productResult.pages); setCategories(categoryResult.items);
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, [page, type, search, category, subcategory, status, sort]);

  useEffect(() => {
    if (!importExportOpen) return undefined;
    function dismissMenu(event) {
      if (event.type === "keydown" && event.key === "Escape") {
        setImportExportOpen(false);
        return;
      }
      if (event.type === "pointerdown" && !importExportRef.current?.contains(event.target)) {
        setImportExportOpen(false);
      }
    }
    document.addEventListener("pointerdown", dismissMenu);
    document.addEventListener("keydown", dismissMenu);
    return () => {
      document.removeEventListener("pointerdown", dismissMenu);
      document.removeEventListener("keydown", dismissMenu);
    };
  }, [importExportOpen]);

  function remove(item) {
    setConfirmState({
      title: `Delete "${item.name}"?`,
      message: "This item will be permanently removed.",
      confirmLabel: "Delete",
      danger: true,
      action: async () => {
        await api(`/api/admin/products/${item._id}`, { method: "DELETE" });
        notify("Product deleted.", "success");
        load();
      },
    });
  }
  function toggleStatus(item) {
    const next = item.status === "published" ? "draft" : "published";
    setConfirmState({
      title: `${next === "draft" ? "Make draft" : "Publish"} "${item.name}"?`,
      message: next === "draft" ? "This item will be hidden from the storefront." : "This item will become visible on the storefront.",
      confirmLabel: next === "draft" ? "Make draft" : "Publish",
      danger: false,
      action: async () => {
        const images = item.images || [];
        const taxonomy = resolveProductFormCategories(item, categories);
        await api(`/api/admin/products/${item._id}`, { method: "PATCH", body: JSON.stringify({
          ...item, ...taxonomy, images, status: next,
        }) });
        notify(`Product moved to ${next}.`, "success");
        load();
      },
    });
  }

  async function exportCsv() {
    if (exporting) return;
    setExporting(true);
    try {
      const query = new URLSearchParams({ scope: exportScope });
      if (exportScope === "filtered") {
        if (search.trim()) query.set("search", search.trim());
        if (category) query.set("category", category);
        if (subcategory) query.set("subcategory", subcategory);
        if (status) query.set("status", status);
      }
      const response = await fetch(`/api/admin/products/export?${query}`);
      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.error || "Could not export products.");
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `mitra-shop-products-${new Date().toISOString().slice(0, 10)}.csv`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 0);
      notify("Products CSV downloaded.", "success");
    } catch (exportError) {
      notify(exportError.message || "Could not export products.", "error");
    } finally {
      setExporting(false);
    }
  }

  function downloadSample() {
    const sampleCategory = categories.find((entry) => entry.active && !entry.parent) || categories.find((entry) => !entry.parent) || null;
    const sampleSubcategory = sampleCategory
      ? categories.find((entry) => String(getCategoryRoot(entry, categories)?._id || "") === String(sampleCategory._id) && String(entry._id) !== String(sampleCategory._id)) || null
      : null;
    const blob = new Blob([createSampleCsv(sampleCategory, sampleSubcategory)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "mitra-shop-products-sample.csv";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  const parentCategories = useMemo(() => categories.filter((entry) => !entry.parent && (type !== "product" || entry.slug !== "ready-made-projects")), [categories, type]);
  const filterSubcategories = useMemo(() => category
    ? categories.filter((entry) => String(entry._id) !== category
      && String(getCategoryRoot(entry, categories)?._id || "") === category
      && (type !== "product" || getCategoryRoot(entry, categories)?.slug !== "ready-made-projects"))
    : [], [categories, category, type]);
  return (
    <>
      <SectionHeading className={type === "product" ? "admin-product-section-heading" : ""} title={title} description={type === "project" ? "Manage the ready-to-build projects shown in the storefront." : "Manage your products, visibility, and inventory."} action={<div className="admin-product-actions">{type === "product" && <div className="admin-import-export" ref={importExportRef}>
        <button
          className="admin-button admin-button--secondary admin-import-export__trigger"
          type="button"
          aria-expanded={importExportOpen}
          aria-controls="admin-import-export-menu"
          onClick={() => setImportExportOpen((open) => !open)}
        >
          Import / Export
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4" /></svg>
        </button>
        {importExportOpen && <div className="admin-import-export__menu" id="admin-import-export-menu">
          <button type="button" className="admin-import-export__item" onClick={() => { setImportExportOpen(false); setBulkImportOpen(true); }}>
            <LineIcon name="upload" />Bulk import CSV
          </button>
          <fieldset className="admin-export-scope">
            <legend>Export scope</legend>
            <label><input type="radio" name="product-export-scope" checked={exportScope === "filtered"} onChange={() => setExportScope("filtered")} />Current filters/search</label>
            <label><input type="radio" name="product-export-scope" checked={exportScope === "all"} onChange={() => setExportScope("all")} />All products</label>
          </fieldset>
          <button type="button" className="admin-import-export__item" onClick={() => { setImportExportOpen(false); exportCsv(); }} disabled={exporting}>
            <LineIcon name="download" />{exporting ? "Exporting…" : "Export CSV"}
          </button>
          <button type="button" className="admin-import-export__item" onClick={() => { setImportExportOpen(false); downloadSample(); }}>
            <LineIcon name="table" />Download sample CSV
          </button>
        </div>}
      </div>}<button className="admin-button admin-button--primary" type="button" onClick={() => setEditor(null)}>{type === "product" ? "+ Add product" : "＋ Add project"}</button></div>} />
      <section className="admin-panel">
        <div className={`admin-toolbar${type === "product" ? " admin-products-toolbar" : ""}`}><label className="admin-search"><span>⌕</span><input value={search} onChange={(event) => { setPage(1); setSearch(event.target.value); }} placeholder={`Search ${type === "project" ? "projects" : "products"}…`} /></label><select aria-label="Filter by category" value={category} onChange={(event) => { setPage(1); setCategory(event.target.value); setSubcategory(""); }}><option value="">All categories</option>{parentCategories.map((entry) => <option key={entry._id} value={entry._id}>{entry.name}</option>)}</select><select aria-label="Filter by subcategory" value={subcategory} disabled={!filterSubcategories.length} onChange={(event) => { setPage(1); setSubcategory(event.target.value); }}><option value="">All subcategories</option>{filterSubcategories.map((entry) => <option key={entry._id} value={entry._id}>{`${"— ".repeat(Math.max(0, getCategoryDepth(entry, categories) - 1))}${entry.name}`}</option>)}</select><select aria-label="Filter by status" value={status} onChange={(event) => { setPage(1); setStatus(event.target.value); }}><option value="">All statuses</option><option value="published">Published</option><option value="draft">Draft</option></select>{type === "product" && <select aria-label="Sort by" value={sort} onChange={(event) => { setPage(1); setSort(event.target.value); }}><option value="newest">Sort by: Newest</option><option value="most_viewed">Sort by: Most viewed</option></select>}</div>
        {error && <p className="admin-notice admin-notice--error" role="alert">{error}</p>}
        {loading ? <div className="admin-loading"><span className="admin-spinner" /> Loading {title.toLowerCase()}…</div> : <DataTable headers={type === "product" ? ["Item", "Category", "Subcategory", "Price", "Stock", "Views", "Status", "Actions"] : ["Item", "Category", "Subcategory", "From", "Kit options", "Stock", "Status", "Actions"]} rows={items.map((item) => <tr key={item._id}>
          <td data-label="Item"><div className="admin-product-cell">{item.images?.[0] ? <img src={item.images[0].startsWith("http") ? item.images[0] : `https://images.unsplash.com/${item.images[0]}?auto=format&fit=crop&w=120&q=80`} alt="" /> : <span className="admin-thumb-placeholder" aria-hidden="true">□</span>}<span><strong title={item.name}>{item.name}</strong><small title={`/${item.slug}`}>/{item.slug}</small></span></div></td>
          <td data-label="Category">{item.category?.name || "Unassigned"}</td><td data-label="Subcategory">{item.subcategory?.name || "—"}</td>{type === "project" ? <>
            <td data-label="From">{money(getProjectFromPrice(item))}</td>
            <td data-label="Kit options">{item.kitOptions?.length || 1}</td>
          </> : <td data-label="Price">{money(item.price)}{item.mrp && <small className="admin-subtext">MRP {money(item.mrp)}</small>}</td>}<td data-label="Stock">{type === "project" && item.kitOptions?.length
            ? (item.kitOptions.find((option) => option.isDefault && option.enabled) || item.kitOptions.find((option) => option.enabled))?.stock ?? "Unlimited"
            : item.stock}</td>{type === "product" && <td data-label="Views">{Number(item.views || 0).toLocaleString("en-IN")}</td>}<td data-label="Status"><StatusPill status={item.status} /></td>
          <td data-label="Actions"><RowActionsMenu onPrimary={() => setEditor(item)} items={[
            { label: item.status === "published" ? "Make draft" : "Publish", onClick: () => toggleStatus(item) },
            { label: "Delete", danger: true, onClick: () => remove(item) },
          ]} /></td>
        </tr>)} emptyText={`No ${title.toLowerCase()} match those filters.`} tableClassName="admin-table--listing admin-table--catalog" />}
        {!loading && pages > 1 && <div className="admin-pagination"><span>Page {page} of {pages}</span><div><button type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</button><button type="button" disabled={page >= pages} onClick={() => setPage((value) => value + 1)}>Next</button></div></div>}
      </section>
      {editor !== undefined && <ProductEditor item={editor} type={type} categories={categories} onClose={() => setEditor(undefined)} onSaved={() => { setEditor(undefined); load(); }} notify={notify} />}
      {bulkImportOpen && <ProductBulkImportModal categories={categories} onClose={() => setBulkImportOpen(false)} onComplete={load} onDownloadSample={downloadSample} />}
      <AdminConfirmModal
        open={Boolean(confirmState)}
        title={confirmState?.title}
        message={confirmState?.message}
        confirmLabel={confirmState?.confirmLabel}
        danger={Boolean(confirmState?.danger)}
        busy={confirmBusy}
        onCancel={() => !confirmBusy && setConfirmState(null)}
        onConfirm={async () => {
          if (!confirmState?.action) return;
          setConfirmBusy(true);
          try {
            await confirmState.action();
            setConfirmState(null);
          } catch (err) {
            notify(err.message, "error");
          } finally {
            setConfirmBusy(false);
          }
        }}
      />
    </>
  );
}

function ProductBulkImportModal({ categories, onClose, onComplete, onDownloadSample }) {
  const [fileName, setFileName] = useState("");
  const [csv, setCsv] = useState("");
  const [duplicateAction, setDuplicateAction] = useState("skip");
  const [previewRows, setPreviewRows] = useState(null);
  const [summary, setSummary] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function selectFile(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError("");
    setPreviewRows(null);
    setSummary(null);
    setFileName(file.name);
    if (file.size > 2 * 1024 * 1024) {
      setCsv("");
      setError("CSV must be 2 MB or smaller.");
      return;
    }
    try {
      setCsv(await file.text());
    } catch (readError) {
      setCsv("");
      setError(readError.message || "Could not read the selected CSV file.");
    }
  }

  async function submit(mode) {
    if (!csv || busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await api("/api/admin/products/bulk-import", {
        method: "POST",
        body: JSON.stringify({ mode, csv, duplicateAction }),
      });
      if (mode === "preview") {
        setPreviewRows(result.rows);
        setSummary(null);
      } else {
        setSummary(result);
        onComplete();
      }
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setBusy(false);
    }
  }

  const validCount = previewRows?.filter((row) => row.status === "valid").length || 0;
  const skippedCount = previewRows?.filter((row) => row.status === "skipped").length || 0;
  const invalidCount = previewRows?.filter((row) => row.status === "invalid").length || 0;

  return (
    <div className="admin-modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && !busy && onClose()}>
      <section className="admin-modal admin-modal--wide admin-csv-modal" role="dialog" aria-modal="true" aria-labelledby="admin-csv-heading">
        <div className="admin-modal__heading"><div><span className="admin-eyebrow">PRODUCT CATALOG</span><h2 id="admin-csv-heading">Bulk import CSV</h2></div><button type="button" className="admin-icon-button" onClick={onClose} disabled={busy} aria-label="Close">×</button></div>
        <p className="admin-csv-help">Upload up to 500 product rows (2 MB max). Category and subcategory IDs are recommended; existing slugs or names also work. Older CSV files with only a category column are supported. Blank category cells keep products unassigned; blank image URLs clear product images. New products default to draft unless the CSV includes status.</p>
        {error && <p className="admin-form-error" role="alert">{error}</p>}
        <div className="admin-csv-controls">
          <label className="admin-upload-button">Choose CSV<input type="file" accept=".csv,text/csv" disabled={busy} onChange={selectFile} /></label>
          <button className="admin-button admin-button--secondary" type="button" onClick={onDownloadSample} disabled={!categories.length}>Download sample CSV</button>
          {!categories.length && <span className="admin-subtext">Add a category to download a sample with a real category ID.</span>}
          <label className="admin-field admin-field--compact">Duplicate slug / SKU<select value={duplicateAction} disabled={busy} onChange={(event) => { setDuplicateAction(event.target.value); setPreviewRows(null); setSummary(null); }}><option value="skip">Skip existing</option><option value="update">Update existing product</option></select></label>
        </div>
        {fileName && <p className="admin-csv-file">{fileName}</p>}
        <div className="admin-modal__actions admin-csv-actions">
          <button className="admin-button admin-button--secondary" type="button" onClick={() => submit("preview")} disabled={busy || !csv}>{busy ? "Working…" : "Preview CSV"}</button>
          <button className="admin-button admin-button--primary" type="button" onClick={() => submit("commit")} disabled={busy || !previewRows || !validCount || Boolean(summary)}>Confirm import</button>
        </div>
        {previewRows && <section className="admin-csv-preview" aria-live="polite">
          <div className="admin-panel__heading"><div><h3>Preview</h3><p>{validCount} ready · {skippedCount} skipped · {invalidCount} invalid</p></div></div>
          {previewRows.length ? <div className="admin-table-wrap"><table className="admin-table">
            <thead><tr><th>Row</th><th>Name / slug</th><th>Category</th><th>Subcategory</th><th>Price</th><th>Stock</th><th>SKU</th><th>Result</th></tr></thead>
            <tbody>{previewRows.map((row) => <tr key={row.rowNumber} className={`admin-csv-preview__row admin-csv-preview__row--${row.status}`}>
              <td data-label="Row">{row.rowNumber}</td><td data-label="Name / slug"><strong>{row.name || "—"}</strong><small>{row.slug}</small></td><td data-label="Category"><strong>{row.category || "—"}</strong><small>{row.categoryId || ""}</small></td><td data-label="Subcategory"><strong>{row.subcategory || "—"}</strong><small>{row.subcategoryId || ""}</small></td><td data-label="Price">{row.price === "" ? "—" : Number.isFinite(Number(row.price)) ? money(row.price) : row.price}</td><td data-label="Stock">{row.stock === "" ? "—" : row.stock}</td><td data-label="SKU">{row.sku || "—"}</td>
              <td data-label="Result"><strong>{row.status === "valid" ? (row.action === "update" ? "Update" : "Ready") : row.status === "skipped" ? "Skipped" : "Invalid"}</strong>{row.reason && <small>{row.reason}</small>}</td>
            </tr>)}</tbody>
          </table></div> : <EmptyState>No product rows found in this CSV.</EmptyState>}
        </section>}
        {summary && <section className="admin-csv-summary" role="status">
          <h3>Import complete</h3>
          <p><strong>{summary.added}</strong> added · <strong>{summary.updated}</strong> updated · <strong>{summary.skipped}</strong> skipped · <strong>{summary.failed}</strong> failed</p>
          {summary.errors.length > 0 && <ul>{summary.errors.map((item) => <li key={`${item.row}-${item.reason}`}>Row {item.row}: {item.reason}</li>)}</ul>}
        </section>}
        <div className="admin-modal__actions"><button type="button" className="admin-button admin-button--secondary" onClick={onClose} disabled={busy}>Close</button></div>
      </section>
    </div>
  );
}

function CategoriesPage({ notify }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editor, setEditor] = useState(undefined);
  const [search, setSearch] = useState("");
  const [categoryType, setCategoryType] = useState("all");
  const [expandedIds, setExpandedIds] = useState(() => new Set());
  const [collapsedIds, setCollapsedIds] = useState(() => new Set());
  const [deleteItem, setDeleteItem] = useState(null);
  const [deleteDestination, setDeleteDestination] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [deleting, setDeleting] = useState(false);
  async function load() {
    setLoading(true); setError("");
    try { setItems((await api("/api/admin/categories")).items); }
    catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);
  const rows = useMemo(() => buildAdminCategoryRows(items), [items]);
  const topLevelCategories = useMemo(() => rows.filter((item) => item.depth === 0), [rows]);
  const query = search.trim().toLowerCase();
  const filteredIds = useMemo(() => new Set(rows.filter((item) => {
    const isHidden = !item.active || item.status === "draft";
    if (categoryType === "top-level" && item.depth !== 0) return false;
    if (categoryType === "subcategories" && item.depth === 0) return false;
    if (categoryType === "hidden" && !isHidden) return false;
    return !query || [item.name, item.slug, item.parent?.name].some((value) => String(value || "").toLowerCase().includes(query));
  }).map((item) => String(item._id))), [rows, categoryType, query]);
  const autoExpand = Boolean(query) || categoryType === "subcategories" || categoryType === "hidden";
  useEffect(() => {
    setCollapsedIds(new Set());
  }, [query, categoryType]);
  const visibleCategories = [];
  topLevelCategories.forEach((parent) => {
    const children = rows.filter((item) => getAdminCategoryParentId(item) === String(parent._id));
    const visibleChildren = children.filter((item) => filteredIds.has(String(item._id)));
    const parentMatches = filteredIds.has(String(parent._id));
    if (!parentMatches && !visibleChildren.length) return;
    visibleCategories.push(parent);
    const expanded = autoExpand ? !collapsedIds.has(String(parent._id)) : expandedIds.has(String(parent._id));
    if (children.length && expanded) {
      visibleCategories.push(...visibleChildren);
    }
  });
  rows.filter((item) => item.depth > 1 && filteredIds.has(String(item._id))).forEach((item) => visibleCategories.push(item));

  function openEditor(item = null, initialParent = null) {
    setEditor({ item, initialParent });
  }

  function toggleExpanded(item) {
    const id = String(item._id);
    if (autoExpand) {
      setCollapsedIds((current) => {
        const next = new Set(current);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        return next;
      });
      return;
    }
    setExpandedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function getSiblingCategories(item) {
    const parentId = getAdminCategoryParentId(item);
    return items
      .filter((entry) => getAdminCategoryParentId(entry) === parentId)
      .sort((left, right) => (Number(left.order) || 0) - (Number(right.order) || 0) || String(left.name).localeCompare(String(right.name)));
  }

  async function moveCategory(item, direction) {
    const siblings = getSiblingCategories(item);
    const currentIndex = siblings.findIndex((entry) => String(entry._id) === String(item._id));
    const nextIndex = currentIndex + direction;
    if (nextIndex < 0 || nextIndex >= siblings.length) return;
    const [moving] = siblings.splice(currentIndex, 1);
    siblings.splice(nextIndex, 0, moving);
    try {
      await api("/api/admin/categories/reorder", {
        method: "PATCH",
        body: JSON.stringify({ categoryIds: siblings.map((entry) => String(entry._id)) }),
      });
      notify("Category order updated.", "success");
      await load();
    } catch (err) {
      notify(err.message, "error");
    }
  }

  async function toggleVisibility(item) {
    const active = !item.active || item.status === "draft";
    try {
      await api(`/api/admin/categories/${item._id}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: item.name,
          slug: item.slug,
          parent: getAdminCategoryParentId(item) || null,
          image: item.image || "",
          description: item.description || "",
          metaTitle: item.metaTitle || "",
          metaDescription: item.metaDescription || "",
          order: Number(item.order) || 0,
          active,
          status: active ? "published" : item.status || "published",
        }),
      });
      notify(active ? "Category shown." : "Category hidden.", "success");
      await load();
    } catch (err) {
      notify(err.message, "error");
    }
  }

  async function confirmDelete() {
    if (!deleteItem) return;
    const hasContents = Boolean(deleteItem.subcategoryCount || deleteItem.productCount);
    if (hasContents && !deleteDestination) {
      setDeleteError("Choose another top-level category before continuing.");
      return;
    }
    setDeleting(true);
    setDeleteError("");
    try {
      await api(`/api/admin/categories/${deleteItem._id}`, {
        method: "DELETE",
        body: JSON.stringify(deleteDestination ? { targetCategoryId: deleteDestination } : {}),
      });
      notify("Category deleted.", "success");
      setDeleteItem(null);
      setDeleteDestination("");
      await load();
    } catch (err) {
      setDeleteError(err.message);
    } finally {
      setDeleting(false);
    }
  }

  const noProductsCount = items.filter((item) => Number(item.productCount || 0) === 0).length;
  const summary = [
    ["Total categories", items.length, "All catalog categories", "▦"],
    ["Top-level", topLevelCategories.length, "Main categories", "▤"],
    ["Subcategories", items.length - topLevelCategories.length, "Nested one level", "⌞"],
    ["Without products", noProductsCount, "No linked products", "◌"],
  ];

  return (
    <div className="admin-categories-page">
      <SectionHeading title="Categories" description="Organize your catalog, category visibility, and dropdown order." action={<button className="admin-button admin-button--primary" type="button" onClick={() => openEditor()}>＋ Add category</button>} />
      <section className="admin-category-summary" aria-label="Category summary">
        {summary.map(([label, value, note, icon]) => <article className="admin-category-summary-card" key={label}>
          <span aria-hidden="true">{icon}</span>
          <div><small>{label}</small><strong>{loading ? "—" : value}</strong><em>{note}</em></div>
        </article>)}
      </section>
      <section className="admin-panel admin-category-panel">
        <div className="admin-toolbar">
          <label className="admin-search"><span>⌕</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search category, slug, or parent…" /></label>
          <select aria-label="Filter categories" value={categoryType} onChange={(event) => setCategoryType(event.target.value)}>
            <option value="all">All categories</option><option value="top-level">Top-level</option><option value="subcategories">Subcategories</option><option value="hidden">Hidden</option>
          </select>
        </div>
        {error && <div className="admin-notice admin-notice--error admin-category-error" role="alert"><span>{error}</span><button type="button" className="admin-button admin-button--secondary" onClick={load}>Try again</button></div>}
        {loading ? <div className="admin-category-skeleton" aria-label="Loading categories">{[0, 1, 2, 3].map((row) => <div key={row}><i /><span /><span /><b /></div>)}</div>
          : error ? null
            : !items.length ? <EmptyState>Add your first category to start organizing the catalog.</EmptyState>
              : !visibleCategories.length ? <EmptyState>No categories match this search or filter.</EmptyState>
                : <div className="admin-category-table-wrap">
                  <table className="admin-table admin-table--listing admin-category-table">
                    <thead><tr><th>Category</th><th>Parent</th><th>Products</th><th>Status</th><th>Actions</th></tr></thead>
                    <tbody>{visibleCategories.map((item) => {
                      const isSubcategory = item.depth > 0;
                      const parentId = getAdminCategoryParentId(item);
                      const parent = items.find((entry) => String(entry._id) === parentId);
                      const siblings = getSiblingCategories(item);
                      const siblingIndex = siblings.findIndex((entry) => String(entry._id) === String(item._id));
                      const canReorder = !query && categoryType === "all";
                      const expanded = autoExpand ? !collapsedIds.has(String(item._id)) : expandedIds.has(String(item._id));
                      const active = Boolean(item.active) && item.status !== "draft";
                      const imageUrl = item.image?.startsWith("http")
                        ? item.image
                        : item.image ? `https://images.unsplash.com/${item.image}?auto=format&fit=crop&w=100&q=80` : "";
                      return <tr key={item._id} className={isSubcategory ? "admin-category-row--sub" : ""}>
                        <td data-label="Category">
                          <div className={`admin-category-cell${isSubcategory ? " is-subcategory" : ""}`}>
                            {isSubcategory
                              ? <span className="admin-category-branch" aria-hidden="true">└</span>
                              : item.subcategoryCount > 0
                                ? <button type="button" className="admin-category-expand" aria-label={`${expanded ? "Collapse" : "Expand"} ${item.name}`} aria-expanded={expanded} onClick={() => toggleExpanded(item)}>{expanded ? "⌄" : "›"}</button>
                                : <span className="admin-category-expand-placeholder" />}
                            {imageUrl ? <img className="admin-category-thumb" src={imageUrl} alt="" /> : <span className="admin-category-thumb admin-category-thumb--empty" aria-hidden="true">▦</span>}
                            <span className="admin-category-details">
                              <strong title={item.name}>{item.name}</strong>
                              <code title={`/${item.slug}`}>{item.slug}</code>
                              <span className={`admin-category-badge${isSubcategory ? " admin-category-badge--sub" : ""}`}>{isSubcategory ? "Subcategory" : "Top-level"}</span>
                              {!isSubcategory && item.subcategoryCount > 0 && <small>{item.subcategoryCount} {item.subcategoryCount === 1 ? "subcategory" : "subcategories"}</small>}
                            </span>
                          </div>
                        </td>
                        <td data-label="Parent">{parent?.name || "—"}</td>
                        <td data-label="Products"><strong>{Number(item.productCount || 0).toLocaleString()}</strong></td>
                        <td data-label="Status"><span className={`admin-category-status${active ? " is-active" : ""}`}>{active ? "Active" : "Hidden"}</span></td>
                        <td data-label="Actions"><div className="admin-category-actions">
                          <div className="admin-category-order-actions">
                            <button type="button" disabled={!canReorder || siblingIndex <= 0} title="Move up" aria-label={`Move ${item.name} up`} onClick={() => moveCategory(item, -1)}>↑</button>
                            <button type="button" disabled={!canReorder || siblingIndex === siblings.length - 1} title="Move down" aria-label={`Move ${item.name} down`} onClick={() => moveCategory(item, 1)}>↓</button>
                          </div>
                          <RowActionsMenu onPrimary={() => openEditor(item)} items={[
                            { label: active ? "Hide" : "Show", onClick: () => toggleVisibility(item) },
                            ...(!isSubcategory ? [{ label: "Add subcategory", onClick: () => openEditor(null, item._id) }] : []),
                            { label: "Delete", danger: true, onClick: () => { setDeleteItem(item); setDeleteDestination(""); setDeleteError(""); } },
                          ]} />
                        </div></td>
                      </tr>;
                    })}</tbody>
                  </table>
                </div>}
      </section>
      {editor !== undefined && <CategoryEditor item={editor.item} initialParent={editor.initialParent} categories={items} onClose={() => setEditor(undefined)} onSaved={() => { setEditor(undefined); load(); }} notify={notify} />}
      {deleteItem && <div className="admin-modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && !deleting && setDeleteItem(null)}>
        <section className="admin-modal admin-category-delete" role="alertdialog" aria-modal="true" aria-labelledby="admin-category-delete-heading">
          <div className="admin-modal__heading"><div><span className="admin-eyebrow">DELETE CATEGORY</span><h2 id="admin-category-delete-heading">Delete “{deleteItem.name}”?</h2></div><button type="button" className="admin-icon-button" disabled={deleting} onClick={() => setDeleteItem(null)} aria-label="Close">×</button></div>
          <p>This action cannot be undone. Confirm what should happen to this category’s contents before deleting it.</p>
          {(deleteItem.subcategoryCount > 0 || deleteItem.productCount > 0)
            ? <div className="admin-category-delete-warning" role="note">
              <strong>This category contains:</strong>
              <ul>
                <li>{deleteItem.subcategoryCount} {deleteItem.subcategoryCount === 1 ? "subcategory" : "subcategories"}</li>
                <li>{Number(deleteItem.productCount || 0).toLocaleString()} {deleteItem.productCount === 1 ? "product" : "products"}</li>
              </ul>
              <label className="admin-field">Move contents to another top-level category
                <select value={deleteDestination} onChange={(event) => { setDeleteDestination(event.target.value); setDeleteError(""); }}>
                  <option value="">Choose a destination</option>
                  {topLevelCategories.filter((category) => String(category._id) !== String(deleteItem._id)).map((category) => <option key={category._id} value={category._id}>{category.name}</option>)}
                </select>
              </label>
              {topLevelCategories.length < 2 && <small>Create another top-level category before deleting this one.</small>}
            </div>
            : <p className="admin-category-delete-warning">No subcategories or products are linked to this category.</p>}
          {deleteError && <p className="admin-form-error" role="alert">{deleteError}</p>}
          <div className="admin-modal__actions">
            <button type="button" className="admin-button admin-button--secondary" disabled={deleting} onClick={() => setDeleteItem(null)}>Cancel</button>
            <button type="button" className="admin-button admin-button--primary admin-category-delete-button" disabled={deleting || ((deleteItem.subcategoryCount > 0 || deleteItem.productCount > 0) && !deleteDestination)} onClick={confirmDelete}>{deleting ? "Deleting…" : "Delete category"}</button>
          </div>
        </section>
      </div>}
    </div>
  );
}

function ArticlesPage({ notify }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [type, setType] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [confirmState, setConfirmState] = useState(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  async function load() {
    setLoading(true); setError("");
    try {
      const query = new URLSearchParams({ page: String(page), limit: "10", search, ...(type ? { type } : {}), ...(status ? { status } : {}) });
      const result = await api(`/api/admin/articles?${query}`);
      setItems(result.items); setPages(result.pages);
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, [page, search, type, status]);
  function remove(item) {
    setConfirmState({
      title: `Delete "${item.title}"?`,
      message: "This article will be permanently deleted.",
      confirmLabel: "Delete",
      danger: true,
      action: async () => {
        await api(`/api/admin/articles/${item._id}`, { method: "DELETE" });
        notify("Article deleted.", "success");
        load();
      },
    });
  }
  function toggleStatus(item) {
    const next = item.status === "published" ? "draft" : "published";
    setConfirmState({
      title: `${next === "draft" ? "Make draft" : "Publish"} "${item.title}"?`,
      message: next === "draft" ? "This article will be hidden from the blog." : "This article will be published to the blog.",
      confirmLabel: next === "draft" ? "Make draft" : "Publish",
      danger: false,
      action: async () => {
        await api(`/api/admin/articles/${item._id}`, { method: "PATCH", body: JSON.stringify({ ...item, status: next }) });
        notify(`Article moved to ${next}.`, "success");
        load();
      },
    });
  }
  return (
    <>
      <SectionHeading title="Blogs & tutorials" description="Write, publish, and manage journal articles and step-by-step tutorials." action={<a className="admin-button admin-button--primary" href="/admin/articles/new">＋ Write article</a>} />
      <section className="admin-panel">
        <div className="admin-toolbar">
          <label className="admin-search"><span>⌕</span><input value={search} onChange={(event) => { setPage(1); setSearch(event.target.value); }} placeholder="Search title or slug…" /></label>
          <select aria-label="Filter by article type" value={type} onChange={(event) => { setPage(1); setType(event.target.value); }}><option value="">All types</option><option value="blog">Blogs</option><option value="tutorial">Tutorials</option></select>
          <select aria-label="Filter by status" value={status} onChange={(event) => { setPage(1); setStatus(event.target.value); }}><option value="">All statuses</option><option value="published">Published</option><option value="draft">Draft</option></select>
        </div>
        {error && <p className="admin-notice admin-notice--error" role="alert">{error}</p>}
        {loading ? <div className="admin-loading"><span className="admin-spinner" /> Loading articles…</div> : <DataTable headers={["Article", "Type", "Updated", "Status", "Actions"]} rows={items.map((item) => <tr key={item._id}>
          <td data-label="Article"><strong title={item.title}>{item.title}</strong><small title={`/${item.slug}`}>/{item.slug}</small></td>
          <td data-label="Type">{item.type === "tutorial" ? "Tutorial" : "Blog"}</td>
          <td data-label="Updated">{dateText(item.updatedAt)}</td>
          <td data-label="Status"><StatusPill status={item.status} /></td>
          <td data-label="Actions"><RowActionsMenu primaryHref={`/admin/articles/${item._id}/edit`} items={[
            { label: item.status === "published" ? "Make draft" : "Publish", onClick: () => toggleStatus(item) },
            ...(item.status === "published" ? [{ label: "View", href: `/blog/${item.slug}`, external: true }] : []),
            { label: "Delete", danger: true, onClick: () => remove(item) },
          ]} /></td>
        </tr>)} emptyText="Create a blog or tutorial to get started." tableClassName="admin-table--listing admin-table--articles" />}
        {!loading && pages > 1 && <div className="admin-pagination"><span>Page {page} of {pages}</span><div><button type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</button><button type="button" disabled={page >= pages} onClick={() => setPage((value) => value + 1)}>Next</button></div></div>}
      </section>
      <AdminConfirmModal
        open={Boolean(confirmState)}
        title={confirmState?.title}
        message={confirmState?.message}
        confirmLabel={confirmState?.confirmLabel}
        danger={Boolean(confirmState?.danger)}
        busy={confirmBusy}
        onCancel={() => !confirmBusy && setConfirmState(null)}
        onConfirm={async () => {
          if (!confirmState?.action) return;
          setConfirmBusy(true);
          try {
            await confirmState.action();
            setConfirmState(null);
          } catch (err) {
            notify(err.message, "error");
          } finally {
            setConfirmBusy(false);
          }
        }}
      />
    </>
  );
}

function OrdersPage({ notify }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [selected, setSelected] = useState(null);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [confirmState, setConfirmState] = useState(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [total, setTotal] = useState(0);
  const [sort, setSort] = useState("createdAt");
  const [direction, setDirection] = useState("desc");
  const [selectedIds, setSelectedIds] = useState([]);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [pendingStatusChange, setPendingStatusChange] = useState(null);
  const [statusBusy, setStatusBusy] = useState(false);
  const [searchReady, setSearchReady] = useState(false);
  async function load() {
    setLoading(true); setError("");
    setSelectedIds([]);
    try {
      const query = new URLSearchParams({ page: String(page), limit: "10", sort, direction, ...(status ? { status } : {}), ...(from ? { from } : {}), ...(to ? { to } : {}), ...(search ? { search } : {}) });
      const result = await api(`/api/admin/orders?${query}`);
      setItems(result.items); setPages(result.pages); setTotal(result.total);
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }
  useEffect(() => {
    setSearch(new URLSearchParams(window.location.search).get("search") || "");
    setSearchReady(true);
  }, []);
  useEffect(() => { if (searchReady) load(); }, [searchReady, status, from, to, search, page, sort, direction]);

  const allVisibleSelected = items.length > 0 && items.every((order) => selectedIds.includes(order._id));
  function toggleVisibleSelection(checked) {
    const visibleIds = items.map((order) => order._id);
    setSelectedIds((current) => checked
      ? [...new Set([...current, ...visibleIds])]
      : current.filter((id) => !visibleIds.includes(id)));
  }

  function requestDelete(orders) {
    setPendingDelete(orders);
  }

  async function confirmDelete() {
    if (!pendingDelete?.length || deleting) return;
    setDeleting(true);
    const results = await Promise.allSettled(
      pendingDelete.map((order) => api(`/api/admin/orders/${order._id}`, { method: "DELETE" })),
    );
    const deletedIds = pendingDelete
      .filter((_, index) => results[index].status === "fulfilled")
      .map((order) => order._id);
    const failedCount = results.length - deletedIds.length;
    if (deletedIds.length) {
      setItems((current) => current.filter((order) => !deletedIds.includes(order._id)));
      setTotal((current) => Math.max(0, current - deletedIds.length));
      setSelectedIds((current) => current.filter((id) => !deletedIds.includes(id)));
      setSelected((current) => current && deletedIds.includes(current._id) ? null : current);
      const nextPage = Math.min(page, Math.max(1, Math.ceil((total - deletedIds.length) / 10)));
      if (nextPage !== page) setPage(nextPage);
      else await load();
    }
    setPendingDelete(null);
    setDeleting(false);
    if (failedCount) {
      notify(
        deletedIds.length
          ? `${deletedIds.length} order(s) deleted; ${failedCount} could not be deleted.`
          : "Could not delete the selected order(s).",
        "error",
      );
    } else {
      notify(deletedIds.length > 1 ? "Orders deleted." : "Order deleted", "success");
    }
  }

  function changeStatus(order, nextStatus) {
    setPendingStatusChange({ order, nextStatus });
  }

  async function confirmOrderStatusChange(reason) {
    if (!pendingStatusChange) return;
    const { order, nextStatus } = pendingStatusChange;
    const note = nextStatus === "Cancelled" ? reason : `Status changed to ${nextStatus}`;
    setStatusBusy(true);
    try {
      const { item } = await api(`/api/admin/orders/${order._id}`, { method: "PATCH", body: JSON.stringify({ status: nextStatus, note }) });
      setSelected(item);
      setPendingStatusChange(null);
      notify("Order status updated.", "success");
      load();
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setStatusBusy(false);
    }
  }
  async function changeRequestStatus(order, orderRequest, nextStatus) {
    let note = `Status changed to ${nextStatus}`;
    if (nextStatus === "Rejected") {
      const reason = window.prompt("Rejection reason (optional):");
      if (reason === null) return;
      note = reason.trim();
    }
    try {
      const { item } = await api(`/api/admin/orders/${order._id}/requests/${orderRequest._id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus, note }),
      });
      setSelected(item);
      setItems((current) => current.map((entry) => entry._id === item._id ? item : entry));
      notify(`Order request ${nextStatus.toLowerCase()}.`, "success");
    } catch (err) {
      notify(err.message, "error");
    }
  }
  return (
    <>
      <SectionHeading title="Orders" description="Review order details, delivery addresses, and fulfillment status." />
      <section className="admin-panel">
        <div className="admin-toolbar">
          <label className="admin-search"><span>⌕</span><input value={search} onChange={(event) => { setPage(1); setSearch(event.target.value); }} placeholder="Search order, customer, or mobile…" /></label>
          <select aria-label="Filter orders by status" value={status} onChange={(event) => { setPage(1); setStatus(event.target.value); }}><option value="">All statuses</option>{orderStatuses.map((value) => <option key={value}>{value}</option>)}</select>
          <label className="admin-date-filter">From<input type="date" value={from} onChange={(event) => { setPage(1); setFrom(event.target.value); }} /></label>
          <label className="admin-date-filter">To<input type="date" value={to} onChange={(event) => { setPage(1); setTo(event.target.value); }} /></label>
          <select aria-label="Sort orders" value={`${sort}:${direction}`} onChange={(event) => { const [nextSort, nextDirection] = event.target.value.split(":"); setSort(nextSort); setDirection(nextDirection); setPage(1); }}><option value="createdAt:desc">Newest first</option><option value="createdAt:asc">Oldest first</option><option value="total:desc">Highest total</option><option value="total:asc">Lowest total</option></select>
        </div>
        <div className="admin-toolbar">
          <label className="admin-check"><input type="checkbox" aria-label="Select all orders on this page" checked={allVisibleSelected} disabled={loading || !items.length} onChange={(event) => toggleVisibleSelection(event.target.checked)} />Select page</label>
          <button className="admin-button admin-button--secondary" type="button" disabled={!selectedIds.length || deleting} onClick={() => requestDelete(items.filter((order) => selectedIds.includes(order._id)))}>
            <TrashIcon /> Delete selected{selectedIds.length ? ` (${selectedIds.length})` : ""}
          </button>
        </div>
        {error && <p className="admin-notice admin-notice--error" role="alert">{error}</p>}
        {loading ? <div className="admin-loading"><span className="admin-spinner" /> Loading orders…</div> : <DataTable headers={["Select", "Order", "Customer", "Placed", "Total", "Status", "Details"]} rows={items.map((order) => <tr key={order._id}>
          <td data-label="Select"><input type="checkbox" aria-label={`Select order ${order.orderId}`} checked={selectedIds.includes(order._id)} onChange={(event) => setSelectedIds((current) => event.target.checked ? [...new Set([...current, order._id])] : current.filter((id) => id !== order._id))} /></td>
          <td data-label="Order"><strong>#{order.orderId}</strong></td><td data-label="Customer"><span>{order.customer?.fullName}</span><small>{order.customer?.email}</small></td><td data-label="Placed">{dateText(order.createdAt)}</td><td data-label="Total">{money(order.total)}</td><td data-label="Status"><StatusPill status={order.status} /></td><td data-label="Details"><div className="admin-row-actions"><button className="admin-inline-button" type="button" onClick={() => setSelected(order)}>View order</button><button className="is-danger" type="button" aria-label={`Delete order ${order.orderId}`} onClick={() => requestDelete([order])}><TrashIcon /> Delete</button></div></td>
        </tr>)} emptyText="Orders will appear here after customers check out." tableClassName="admin-table--listing admin-table--orders" />}
        {!loading && <div className="admin-pagination"><span>{total} order{total === 1 ? "" : "s"} · Page {page} of {pages}</span><div><button type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</button><button type="button" disabled={page >= pages} onClick={() => setPage((value) => value + 1)}>Next</button></div></div>}
      </section>
      {selected && <OrderDetails order={selected} onClose={() => setSelected(null)} onDelete={() => requestDelete([selected])} onStatusChange={changeStatus} onRequestStatusChange={changeRequestStatus} />}
      {pendingDelete && <div className="admin-modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && !deleting && setPendingDelete(null)}>
        <section className="admin-modal" role="alertdialog" aria-modal="true" aria-labelledby="admin-delete-order-heading" aria-describedby="admin-delete-order-description">
          <div className="admin-modal__heading"><div><span className="admin-eyebrow">DELETE ORDER</span><h2 id="admin-delete-order-heading">Confirm deletion</h2></div></div>
          <p id="admin-delete-order-description">{pendingDelete.length === 1 ? "Delete this order permanently? This cannot be undone." : `Delete these ${pendingDelete.length} orders permanently? This cannot be undone.`}</p>
          <div className="admin-modal__actions"><button className="admin-button admin-button--secondary" type="button" disabled={deleting} onClick={() => setPendingDelete(null)}>Cancel</button><button className="admin-button admin-button--danger" type="button" disabled={deleting} onClick={confirmDelete}>{deleting ? "Deleting…" : "Delete"}</button></div>
        </section>
      </div>}
      <AdminConfirmModal
        open={Boolean(pendingStatusChange)}
        title={pendingStatusChange ? `Change order ${pendingStatusChange.order.orderId} to "${pendingStatusChange.nextStatus}"?` : ""}
        message={pendingStatusChange?.nextStatus === "Cancelled" ? "Enter a short cancellation reason below." : "Customer will be notified of this status update."}
        confirmLabel={pendingStatusChange?.nextStatus === "Cancelled" ? "Cancel order" : "Confirm"}
        danger={pendingStatusChange?.nextStatus === "Cancelled"}
        requireReason={pendingStatusChange?.nextStatus === "Cancelled"}
        reasonLabel="Cancellation reason"
        reasonPlaceholder="e.g. Out of stock or customer requested"
        busy={statusBusy}
        onCancel={() => !statusBusy && setPendingStatusChange(null)}
        onConfirm={confirmOrderStatusChange}
      />
    </>
  );
}

function OrderDetails({ order, onClose, onDelete, onStatusChange, onRequestStatusChange }) {
  const address = order.deliveryAddress || {};
  const mapUrl = Number.isFinite(address.lat) && Number.isFinite(address.lng)
    ? `https://www.openstreetmap.org/?mlat=${address.lat}&mlon=${address.lng}#map=16/${address.lat}/${address.lng}`
    : `https://www.openstreetmap.org/search?query=${encodeURIComponent([address.address, address.city, address.state, address.pincode].filter(Boolean).join(", "))}`;
  const history = order.statusHistory || [];
  const terminal = order.status === "Cancelled" || order.status === "Delivered";
  const currentIndex = orderStatuses.indexOf(order.status);
  const allowedStatuses = terminal ? [order.status] : [
    order.status,
    ...(orderStatuses[currentIndex + 1] ? [orderStatuses[currentIndex + 1]] : []),
    "Cancelled",
  ];
  const requestStatusOptions = {
    return: {
      Requested: ["Approved", "Rejected"],
      Approved: ["Picked up"],
      "Picked up": ["Refunded"],
    },
    exchange: {
      Requested: ["Approved", "Rejected"],
      Approved: ["Picked up"],
      "Picked up": ["New item shipped"],
    },
    cancel: {},
  };
  return (
    <div className="admin-modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="admin-modal admin-modal--wide" role="dialog" aria-modal="true" aria-labelledby="admin-order-heading">
        <div className="admin-modal__heading"><div><span className="admin-eyebrow">ORDER DETAILS</span><h2 id="admin-order-heading">#{order.orderId}</h2></div><button type="button" className="admin-icon-button" onClick={onClose} aria-label="Close">×</button></div>
        <div className="admin-order-grid">
          <section className="admin-detail-card"><h3>Customer</h3><strong>{order.customer?.fullName}</strong><p>{order.customer?.email}</p><p>{order.customer?.mobile}</p><small>Order date: {dateText(order.createdAt)}</small></section>
          <section className="admin-detail-card"><h3>Delivery address</h3><strong>{address.fullName}</strong><p>{[address.address, address.landmark, address.city, address.state, address.pincode].filter(Boolean).join(", ")}</p><p>{address.mobile}</p><a className="admin-text-link" href={mapUrl} target="_blank" rel="noreferrer">View on map ↗</a></section>
        </div>
        <section className="admin-detail-card admin-order-items"><h3>Items</h3>{order.items?.map((item, index) => <div className="admin-order-item" key={`${item.id}-${item.kitOptionId || index}`}><span>{item.name}{item.kitOptionName && <small>{item.kitOptionName}</small>}<small>{item.quantity} × {money(item.price)}</small></span><strong>{money(item.total)}</strong></div>)}<div className="admin-order-total"><span>Total</span><strong>{money(order.total)}</strong></div><p className="admin-payment-note">Payment: {order.payment?.label} · {order.payment?.status}</p></section>
        <section className="admin-detail-card admin-order-requests">
          <div className="admin-panel__heading"><div><h3>Customer requests</h3><p>Cancellation, return, and exchange requests for this order.</p></div></div>
          {order.orderRequests?.length ? <div className="admin-order-request-list">{order.orderRequests.map((orderRequest) => {
            const allowed = requestStatusOptions[orderRequest.type]?.[orderRequest.status] || [];
            return (
              <article className="admin-order-request" key={orderRequest._id}>
                <div className="admin-panel__heading">
                  <div><h4>{orderRequest.type[0].toUpperCase() + orderRequest.type.slice(1)} request</h4><p>Created {dateText(orderRequest.createdAt)}</p></div>
                  <StatusPill status={orderRequest.status} />
                </div>
                <p><strong>Items:</strong> {orderRequest.items?.map((item) => `${item.name} (Qty ${item.quantity})`).join(", ")}</p>
                <p><strong>Reason:</strong> {orderRequest.reason}</p>
                {orderRequest.comment && <p><strong>Comment:</strong> {orderRequest.comment}</p>}
                {orderRequest.refundMethod && <p><strong>Refund method:</strong> {orderRequest.refundMethod === "original" ? "Original payment" : "Store credit"}</p>}
                {orderRequest.exchangeOption && <p><strong>Exchange:</strong> {orderRequest.exchangeOption === "same-product" ? "Same product" : `Different variant${orderRequest.requestedVariant ? ` — ${orderRequest.requestedVariant}` : ""}`}</p>}
                {orderRequest.photos?.length > 0 && <div className="admin-order-request-photos">{orderRequest.photos.map((photo, index) => <a href={photo} target="_blank" rel="noreferrer" key={photo}>Photo {index + 1}</a>)}</div>}
                {orderRequest.history?.length > 0 && <ol className="admin-timeline">{orderRequest.history.map((event, index) => <li key={`${event.status}-${event.at}-${index}`}><i /><div><strong>{event.status}</strong><small>{dateText(event.at)}{event.note ? ` · ${event.note}` : ""}</small></div></li>)}</ol>}
                <div className="admin-order-request-actions">
                  {orderRequest.status === "Requested" && orderRequest.type !== "cancel" && <>
                    <button className="admin-button" type="button" onClick={() => onRequestStatusChange(order, orderRequest, "Approved")}>Approve</button>
                    <button className="admin-button admin-button--secondary" type="button" onClick={() => onRequestStatusChange(order, orderRequest, "Rejected")}>Reject</button>
                  </>}
                  {allowed.filter((value) => !["Approved", "Rejected"].includes(value)).map((value) => (
                    <button className="admin-button admin-button--secondary" type="button" key={value} onClick={() => onRequestStatusChange(order, orderRequest, value)}>{value}</button>
                  ))}
                </div>
              </article>
            );
          })}</div> : <p>No customer requests for this order.</p>}
        </section>
        <section className="admin-detail-card"><div className="admin-panel__heading"><div><h3>Status timeline</h3><p>Current status: <StatusPill status={order.status} /></p></div>{terminal ? null : <label className="admin-field admin-field--compact">Update status<select value={order.status} onChange={(event) => event.target.value !== order.status && onStatusChange(order, event.target.value)}>{allowedStatuses.map((value) => <option key={value}>{value}</option>)}</select></label>}</div><ol className="admin-timeline">{history.map((event, index) => <li key={`${event.status}-${event.at}-${index}`}><i /><div><strong>{event.status}</strong><small>{dateText(event.at)}{event.note ? ` · ${event.note}` : ""}</small></div></li>)}</ol></section>
        <div className="admin-modal__actions"><div className="admin-row-actions"><button className="is-danger" type="button" onClick={onDelete}><TrashIcon /> Delete order</button></div><button className="admin-button admin-button--secondary" type="button" onClick={onClose}>Close</button></div>
      </section>
    </div>
  );
}

function CustomersPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [confirmState, setConfirmState] = useState(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [total, setTotal] = useState(0);
  const [sort, setSort] = useState("newest");
  const [selected, setSelected] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [profileError, setProfileError] = useState("");
  useEffect(() => {
    let active = true;
    setLoading(true); setError("");
    const timer = setTimeout(() => {
      const query = new URLSearchParams({ search, page: String(page), limit: "10", sort });
      api(`/api/admin/customers?${query}`)
        .then((result) => { if (active) { setItems(result.items); setPages(result.pages); setTotal(result.total); } })
        .catch((err) => { if (active) setError(err.message); })
        .finally(() => { if (active) setLoading(false); });
    }, 180);
    return () => { active = false; clearTimeout(timer); };
  }, [search, page, sort]);

  async function loadProfileOrders(customerId, ordersPage = 1, initial = false) {
    if (initial) setProfileLoading(true);
    else setOrdersLoading(true);
    setProfileError("");
    try {
      setSelected((await api(`/api/admin/customers/${customerId}?page=${ordersPage}`)).item);
    } catch (err) {
      setProfileError(err.message);
    } finally {
      if (initial) setProfileLoading(false);
      else setOrdersLoading(false);
    }
  }
  function openProfile(customer) {
    setSelected(null);
    loadProfileOrders(customer._id, 1, true);
  }
  function openCustomerOrders(customer) {
    openProfile(customer);
  }
  return (
    <>
      <SectionHeading title="Customers" description="Filter customer accounts by order activity and lifetime spend." />
      <section className="admin-panel">
        <div className="admin-toolbar">
          <label className="admin-search"><span>⌕</span><input value={search} onChange={(event) => { setPage(1); setSearch(event.target.value); }} placeholder="Search name, email, or mobile…" /></label>
          <label className="admin-field admin-field--compact">Sort by<select value={sort} onChange={(event) => { setPage(1); setSort(event.target.value); }}><option value="newest">Newest</option><option value="most_orders">Most orders</option><option value="highest_spend">Highest spend</option></select></label>
        </div>
        {error && <p className="admin-notice admin-notice--error" role="alert">{error}</p>}
        {loading ? <div className="admin-loading"><span className="admin-spinner" /> Loading customers…</div> : <DataTable headers={["Customer", "Mobile", "Joined", "Total orders", "Total spent", "Details"]} rows={items.map((customer) => <tr key={customer._id} role="button" tabIndex={0} aria-label={`View orders for ${customer.fullName}`} onClick={() => openCustomerOrders(customer)} onKeyDown={(event) => { if (event.target === event.currentTarget && (event.key === "Enter" || event.key === " ")) { event.preventDefault(); openCustomerOrders(customer); } }}>
          <td data-label="Customer"><strong title={customer.fullName}>{customer.fullName}</strong><small title={customer.email}>{customer.email}</small>{customer.isTopCustomer && <span className="admin-top-customer">Top customer</span>}</td>
          <td data-label="Mobile">{customer.mobile || "—"}</td><td data-label="Joined">{dateText(customer.createdAt)}</td><td data-label="Total orders">{customer.ordersCount}</td><td data-label="Total spent">{money(customer.lifetimeSpend)}</td>
          <td data-label="Details"><button className="admin-inline-button" type="button" onClick={(event) => { event.stopPropagation(); openCustomerOrders(customer); }}>View orders</button></td>
        </tr>)} emptyText="No customers found." tableClassName="admin-table--listing admin-table--customers" />}
        {!loading && <div className="admin-pagination"><span>{total} customer{total === 1 ? "" : "s"} · Page {page} of {pages}</span><div><button type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</button><button type="button" disabled={page >= pages} onClick={() => setPage((value) => value + 1)}>Next</button></div></div>}
      </section>
      {profileLoading && <div className="admin-loading"><span className="admin-spinner" /> Loading customer…</div>}
      {profileError && !selected && <p className="admin-notice admin-notice--error" role="alert">{profileError}</p>}
      {selected && <CustomerDetails customer={selected} loading={ordersLoading} error={profileError} onPageChange={(nextPage) => loadProfileOrders(selected._id, nextPage)} onClose={() => setSelected(null)} />}
    </>
  );
}

function CustomerDetails({ customer, loading, error, onPageChange, onClose }) {
  return (
    <div className="admin-modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="admin-modal admin-modal--wide" role="dialog" aria-modal="true" aria-labelledby="admin-customer-heading">
        <div className="admin-modal__heading"><div><span className="admin-eyebrow">CUSTOMER PROFILE</span><h2 id="admin-customer-heading">{customer.fullName}</h2></div><button type="button" className="admin-icon-button" onClick={onClose} aria-label="Close">×</button></div>
        <div className="admin-order-grid">
          <section className="admin-detail-card"><h3>Contact</h3><p>{customer.email}</p><p>{customer.mobile || "No mobile on file"}</p><small>Joined {dateText(customer.createdAt)}</small></section>
          <section className="admin-detail-card"><h3>Customer value</h3><strong>{customer.ordersCount} orders</strong><p>{money(customer.lifetimeSpend)} lifetime spend</p></section>
        </div>
        <section className="admin-detail-card admin-order-items">
          <div className="admin-panel__heading"><div><h3>Orders ({customer.ordersCount})</h3><p>All customer orders, newest first</p></div><a className="admin-text-link" href="/admin/orders">Open order manager <span>→</span></a></div>
          {error && <p className="admin-notice admin-notice--error" role="alert">{error}</p>}
          {loading ? <div className="admin-loading"><span className="admin-spinner" /> Loading orders…</div> : customer.recentOrders?.length ? customer.recentOrders.map((order) => <div className="admin-order-item" key={order._id}>
            <span><strong>#{order.orderId}</strong><small>{dateText(order.createdAt)} · {order.status}</small></span>
            <span className="admin-customer-order-total"><strong>{money(order.total)}</strong><a className="admin-inline-button" href={`/admin/orders?search=${encodeURIComponent(order.orderId)}`}>View order</a></span>
          </div>) : <EmptyState>No orders found.</EmptyState>}
          {!loading && customer.ordersCount > 0 && <div className="admin-pagination"><span>Page {customer.ordersPage} of {customer.ordersPages}</span><div><button type="button" disabled={customer.ordersPage <= 1} onClick={() => onPageChange(customer.ordersPage - 1)}>Previous</button><button type="button" disabled={customer.ordersPage >= customer.ordersPages} onClick={() => onPageChange(customer.ordersPage + 1)}>Next</button></div></div>}
        </section>
        <div className="admin-modal__actions"><button className="admin-button admin-button--secondary" type="button" onClick={onClose}>Close</button></div>
      </section>
    </div>
  );
}

function InventoryPage({ notify }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [confirmState, setConfirmState] = useState(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [editing, setEditing] = useState(null);

  useEffect(() => {
    const stockFilter = new URLSearchParams(window.location.search).get("stock");
    if (stockFilter === "low" || stockFilter === "out") setFilter(stockFilter);
  }, []);

  async function load() {
    setLoading(true); setError("");
    try {
      const stock = filter === "out" ? "out" : filter === "low" ? "low" : "all";
      const query = new URLSearchParams({ page: String(page), limit: "20", type: "product", search, stock });
      const result = await api(`/api/admin/products?${query}`);
      setItems(result.items); setPages(result.pages);
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, [filter, search, page]);

  async function saveAdjustment(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const quantity = Number(form.get("quantity"));
    const reason = String(form.get("reason") || "").trim();
    if (!reason || reason.length < 3) return;
    try {
      await api(`/api/admin/products/${editing._id}/stock`, { method: "PATCH", body: JSON.stringify({ quantity, reason }) });
      notify("Stock adjustment saved.", "success"); setEditing(null); load();
    } catch (err) { notify(err.message, "error"); }
  }

  return (
    <>
      <SectionHeading title="Inventory" description="Review stock health and record traceable quantity adjustments." />
      <section className="admin-panel">
        <div className="admin-toolbar">
          <label className="admin-search"><span>⌕</span><input value={search} onChange={(event) => { setPage(1); setSearch(event.target.value); }} placeholder="Search inventory…" /></label>
          <div className="admin-stock-tabs" role="group" aria-label="Inventory stock filter">
            {[["all", "All"], ["low", "Low stock"], ["out", "Out of stock"]].map(([value, label]) => (
              <button key={value} type="button" aria-pressed={filter === value} onClick={() => { setPage(1); setFilter(value); }}>{label}</button>
            ))}
          </div>
        </div>
        {error && <p className="admin-notice admin-notice--error" role="alert">{error}</p>}
        {loading ? <div className="admin-loading"><span className="admin-spinner" /> Loading inventory…</div> : <DataTable headers={["Product", "Stock", "Threshold", "Status", "Action"]} rows={items.map((item) => <tr key={item._id}><td data-label="Product"><strong title={item.name}>{item.name}</strong><small title={`/${item.slug}`}>/{item.slug}</small></td><td data-label="Stock">{item.stock}</td><td data-label="Threshold">{getLowStockThreshold(item)}</td><td data-label="Status"><StatusPill status={item.stock === 0 ? "Out of stock" : item.stock <= getLowStockThreshold(item) ? "Low stock" : "In stock"} /></td><td data-label="Action"><button className="admin-inline-button" type="button" onClick={() => setEditing(item)}>Update stock</button></td></tr>)} emptyText="No inventory matches these filters." tableClassName="admin-table--listing admin-table--inventory" />}
        {!loading && <div className="admin-pagination"><span>Page {page} of {pages}</span><div><button type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</button><button type="button" disabled={page >= pages} onClick={() => setPage((value) => value + 1)}>Next</button></div></div>}
      </section>
      {editing && <div className="admin-modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setEditing(null)}><form className="admin-modal" onSubmit={saveAdjustment}><div className="admin-modal__heading"><div><span className="admin-eyebrow">STOCK ADJUSTMENT</span><h2>{editing.name}</h2></div><button type="button" className="admin-icon-button" onClick={() => setEditing(null)} aria-label="Close">×</button></div><div className="admin-form-stack"><label className="admin-field">New quantity<input name="quantity" type="number" min="0" max="1000000" step="1" defaultValue={editing.stock} required /></label><label className="admin-field">Reason<input name="reason" minLength="3" maxLength="300" placeholder="Received shipment or inventory correction" required /></label></div><div className="admin-modal__actions"><button type="button" className="admin-button admin-button--secondary" onClick={() => setEditing(null)}>Cancel</button><button type="submit" className="admin-button admin-button--primary">Save adjustment</button></div></form></div>}
    </>
  );
}

function AnalyticsPage() {
  const [period, setPeriod] = useState("30d");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    setData(null); setError("");
    api(`/api/admin/dashboard?period=${period}`).then(setData).catch((err) => setError(err.message));
  }, [period]);
  if (error) return <p className="admin-notice admin-notice--error" role="alert">{error}</p>;
  if (!data) return <div className="admin-loading"><span className="admin-spinner" /> Loading analytics…</div>;
  return (
    <>
      <SectionHeading title="Analytics" description="Sales, order, product, and customer summaries for the selected period." action={<label className="admin-field admin-field--compact">Period<select value={period} onChange={(event) => setPeriod(event.target.value)}><option value="7d">Last 7 days</option><option value="30d">Last 30 days</option><option value="90d">Last 90 days</option><option value="all">All time</option></select></label>} />
      <div className="admin-metrics"><MetricCard label="Gross revenue" value={money(data.grossRevenue)} note="Cancelled excluded" icon="₹" /><MetricCard label="Orders" value={data.orderCount} note="In period" icon="▧" /><MetricCard label="Average order" value={money(data.averageOrderValue)} note="Eligible orders" icon="≈" /><MetricCard label="New customers" value={data.newCustomers} note="Joined in period" icon="♙" /><MetricCard label="Out of stock" value={data.outOfStock} note="Published products" icon="0" /></div>
      <div className="admin-overview-grid"><section className="admin-panel"><div className="admin-panel__heading"><div><h3>Sales trend</h3><p>UTC reporting dates</p></div></div>{data.salesSeries.length ? <DataTable headers={["Date", "Orders", "Revenue"]} rows={data.salesSeries.map((entry) => <tr key={entry._id}><td data-label="Date">{entry._id}</td><td data-label="Orders">{entry.orders}</td><td data-label="Revenue">{money(entry.revenue)}</td></tr>)} /> : <EmptyState>No sales data.</EmptyState>}</section><section className="admin-panel"><div className="admin-panel__heading"><div><h3>Top products</h3><p>By units sold</p></div></div>{data.topProducts.length ? <DataTable headers={["Product", "Units", "Revenue"]} rows={data.topProducts.map((item) => <tr key={item._id}><td data-label="Product"><strong>{item._id}</strong></td><td data-label="Units">{item.quantity}</td><td data-label="Revenue">{money(item.revenue)}</td></tr>)} /> : <EmptyState>No product sales.</EmptyState>}</section></div>
    </>
  );
}

function NotificationsPage({ notify, onDirtyChange = () => {}, saveActionRef }) {
  const [items, setItems] = useState([]);
  const [events, setEvents] = useState({});
  const [eventDefs, setEventDefs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);
  const [broadcast, setBroadcast] = useState({ title: "", message: "", link: "/landing-page-two" });
  const [broadcastBusy, setBroadcastBusy] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const [notifRes, settingsRes] = await Promise.all([
        api("/api/admin/notifications"),
        api("/api/admin/notifications/settings"),
      ]);
      setItems(notifRes.items || []);
      setEvents(settingsRes.settings?.events || {});
      setEventDefs(settingsRes.eventDefinitions || []);
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { load(); }, []);

  function toggleSetting(key, channel) {
    const enabled = !(events[key]?.[channel] ?? true);
    const nextEvents = {
      ...events,
      [key]: {
        inApp: events[key]?.inApp ?? true,
        email: events[key]?.email ?? true,
        [channel]: enabled,
      },
    };
    setEvents(nextEvents);
    onDirtyChange(true);
  }

  async function saveSettings() {
    setSavingSettings(true);
    try {
      const result = await api("/api/admin/notifications/settings", {
        method: "PUT",
        body: JSON.stringify({ events }),
      });
      setEvents(result.settings.events);
      onDirtyChange(false);
      notify("Notification preferences updated.");
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setSavingSettings(false);
    }
    useSettingsSaveAction(saveActionRef, () => saveSettings());
  }

  async function markAllRead() {
    try {
      await api("/api/admin/notifications", { method: "PATCH", body: JSON.stringify({ markAll: true }) });
      setItems((curr) => curr.map((item) => ({ ...item, isRead: true })));
      notify("All notifications marked as read.");
    } catch (err) {
      notify(err.message, "error");
    }
  }

  async function sendBroadcast(event) {
    event.preventDefault();
    setBroadcastBusy(true);
    try {
      const res = await api("/api/admin/notifications/broadcast", {
        method: "POST",
        body: JSON.stringify(broadcast),
      });
      setBroadcast({ title: "", message: "", link: "/landing-page-two" });
      notify(`Broadcast sent to ${res.count} customer(s).`);
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setBroadcastBusy(false);
    }
  }

  if (loading) return <div className="admin-loading"><span className="admin-spinner" /> Loading notifications…</div>;

  return (
    <>
      <SectionHeading
        title="Notifications"
        description="Manage in-app & email triggers, view admin alerts, and broadcast announcements to customers."
        action={items.some((i) => !i.isRead) ? <button type="button" className="admin-button admin-button--secondary" onClick={markAllRead}>Mark all read</button> : null}
      />

      <div className="admin-overview-grid">
        <section className="admin-panel">
          <div className="admin-panel__heading"><div><h3>Event toggles</h3><p>Enable or disable In-App and Email alerts per event</p></div></div>
          <DataTable
            headers={["Event", "Audience", "In-app", "Email"]}
            rows={eventDefs.map((def) => (
              <tr key={def.key}>
                <td data-label="Event"><strong>{def.label}</strong></td>
                <td data-label="Audience">{def.audience}</td>
                <td data-label="In-app">
                  <input type="checkbox" disabled={savingSettings} checked={events[def.key]?.inApp !== false} onChange={() => toggleSetting(def.key, "inApp")} aria-label={`${def.label} in-app`} />
                </td>
                <td data-label="Email">
                  <input type="checkbox" disabled={savingSettings} checked={events[def.key]?.email !== false} onChange={() => toggleSetting(def.key, "email")} aria-label={`${def.label} email`} />
                </td>
              </tr>
            ))}
          />
          <div className="admin-modal__actions settings-notification-save">
            <button type="button" className="admin-button admin-button--primary" disabled={savingSettings} onClick={saveSettings}>
              {savingSettings ? "Saving…" : "Save changes"}
            </button>
          </div>
        </section>

        <section className="admin-panel">
          <div className="admin-panel__heading"><div><h3>Broadcast to customers</h3><p>Send an in-app announcement to every customer account</p></div></div>
          <form className="admin-form-stack" onSubmit={sendBroadcast}>
            <label className="admin-field">Title<input value={broadcast.title} onChange={(e) => setBroadcast((b) => ({ ...b, title: e.target.value }))} placeholder="Weekend Maker Sale — 10% Off" minLength={2} maxLength={120} required /></label>
            <label className="admin-field">Message<textarea rows={3} value={broadcast.message} onChange={(e) => setBroadcast((b) => ({ ...b, message: e.target.value }))} placeholder="Use code MITRA10 at checkout..." minLength={4} maxLength={600} required /></label>
            <label className="admin-field">Target link (optional)<input value={broadcast.link} onChange={(e) => setBroadcast((b) => ({ ...b, link: e.target.value }))} placeholder="/landing-page-two" maxLength={300} /></label>
            <div className="admin-modal__actions"><button type="submit" className="admin-button admin-button--primary" disabled={broadcastBusy}>{broadcastBusy ? "Sending…" : "Send broadcast"}</button></div>
          </form>
        </section>
      </div>

      <section className="admin-panel" style={{ marginTop: "20px" }}>
        <div className="admin-panel__heading"><div><h3>Recent admin alerts</h3><p>Latest 50 store activity notifications</p></div></div>
        <DataTable
          headers={["Alert", "Details", "Time", "Status"]}
          rows={items.map((item) => (
            <tr key={item._id}>
              <td data-label="Alert"><strong>{item.title}</strong></td>
              <td data-label="Details">{item.message}</td>
              <td data-label="Time">{dateText(item.createdAt)}</td>
              <td data-label="Status"><StatusPill status={item.isRead ? "Read" : "Unread"} /></td>
            </tr>
          ))}
          emptyText="No admin notifications yet."
        />
      </section>
    </>
  );
}

function IntegrationsPage({ notify, mode = "third-party", onDirtyChange = () => {}, saveActionRef }) {
  const [providers, setProviders] = useState([]);
  const [values, setValues] = useState({});
  const [clearFields, setClearFields] = useState({});
  const [replaceSecret, setReplaceSecret] = useState(false);
  const [testResults, setTestResults] = useState({});
  const [recentChecks, setRecentChecks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState("");
  const [testingKey, setTestingKey] = useState("");
  const [error, setError] = useState("");
  const [encryptionKeyAvailable, setEncryptionKeyAvailable] = useState(false);
  const [dirtyProviderKeys, setDirtyProviderKeys] = useState([]);
  const [savedProviders, setSavedProviders] = useState({});

  function markProviderDirty(providerKey) {
    onDirtyChange(true);
    setDirtyProviderKeys((current) => current.includes(providerKey) ? current : [...current, providerKey]);
  }

  function updateProvider(providerKey, update) {
    markProviderDirty(providerKey);
    setSavedProviders((current) => ({ ...current, [providerKey]: false }));
    setProviders((current) => current.map((item) => item.key === providerKey ? update(item) : item));
  }

  function applyProviders(items) {
    setProviders(items);
    setValues(Object.fromEntries(items.map((provider) => [
      provider.key,
      Object.fromEntries(provider.fields.map((field) => [
        field.key,
        field.secret || field.source === "environment" ? "" : field.value,
      ])),
    ])));
    setClearFields({});
    setReplaceSecret(false);
  }

  async function load() {
    setLoading(true);
    setError("");
    try {
      const result = await api("/api/admin/integrations");
      applyProviders(result.providers);
      setRecentChecks(result.recaptchaChecks || []);
      setEncryptionKeyAvailable(Boolean(result.encryptionKeyAvailable));
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  async function save(provider, bulk = false) {
    const secretNeedsEncryption = provider.fields.some((field) => (
      field.secret
      && values[provider.key]?.[field.key]?.trim()
      && !clearFields[provider.key]?.[field.key]
    ));
    if (secretNeedsEncryption && !encryptionKeyAvailable) {
      setError("Server पर encryption key सेट नहीं है. Save करने से पहले server पर valid INTEGRATION_ENCRYPTION_KEY सेट करें।");
      return false;
    }
    setSavingKey(provider.key);
    setError("");
    setSavedProviders((current) => ({ ...current, [provider.key]: false }));
    try {
      const result = await api("/api/admin/integrations", {
        method: "PUT",
        body: JSON.stringify({
          provider: provider.key,
          enabled: provider.enabled,
          values: values[provider.key] || {},
          ...(provider.key === "recaptcha" ? { recaptchaSettings: provider.settings } : {}),
          clearFields: Object.entries(clearFields[provider.key] || {})
            .filter(([, clear]) => clear)
            .map(([field]) => field),
        }),
      });
      const savedProvider = result.providers.find((item) => item.key === provider.key);
      setProviders((current) => current.map((item) => item.key === provider.key ? savedProvider : item));
      setValues((current) => ({
        ...current,
        [provider.key]: Object.fromEntries(savedProvider.fields.map((field) => [
          field.key,
          field.secret || field.source === "environment" ? "" : field.value,
        ])),
      }));
      setClearFields((current) => ({ ...current, [provider.key]: {} }));
      setReplaceSecret(false);
      setRecentChecks(result.recaptchaChecks || []);
      setTestResults((current) => ({ ...current, [provider.key]: null }));
      setSavedProviders((current) => ({ ...current, [provider.key]: true }));
      if (!bulk) {
        const remainingDirtyKeys = dirtyProviderKeys.filter((key) => key !== provider.key);
        setDirtyProviderKeys(remainingDirtyKeys);
        onDirtyChange(remainingDirtyKeys.length > 0);
        notify(`${provider.label} settings saved.`);
      }
      return true;
    } catch (saveError) {
      setError(saveError.message);
      return false;
    } finally {
      setSavingKey("");
    }
  }

  async function saveAllChanges() {
    if (savingKey || testingKey || !dirtyProviderKeys.length) return;
    for (const key of dirtyProviderKeys) {
      const provider = providers.find((item) => item.key === key);
      if (provider && !(await save(provider, true))) return;
    }
    setDirtyProviderKeys([]);
    onDirtyChange(false);
    notify("Settings saved.");
  }
  useSettingsSaveAction(saveActionRef, saveAllChanges);

  async function testConnection(provider) {
    setTestingKey(provider.key);
    setTestResults((current) => ({ ...current, [provider.key]: null }));
    try {
      const result = await api("/api/admin/integrations/test", {
        method: "POST",
        body: JSON.stringify({
          provider: provider.key,
          values: values[provider.key] || {},
          clearFields: Object.entries(clearFields[provider.key] || {})
            .filter(([, clear]) => clear)
            .map(([field]) => field),
        }),
      });
      setTestResults((current) => ({ ...current, [provider.key]: result }));
    } catch (testError) {
      setTestResults((current) => ({ ...current, [provider.key]: { ok: false, message: testError.message } }));
    } finally {
      setTestingKey("");
    }
  }

  if (loading) return <div className="admin-loading"><span className="admin-spinner" /> Loading integrations…</div>;
  const displayedProviders = providers.filter((provider) => mode === "recaptcha"
    ? provider.key === "recaptcha"
    : provider.key !== "recaptcha");

  return (
    <>
      <SectionHeading
        title={mode === "recaptcha" ? "reCAPTCHA" : "Integrations"}
        description={mode === "recaptcha"
          ? "Manage spam protection, per-form checks, score thresholds, and recent results."
          : "Manage third-party services. Database secrets are encrypted and never returned in full."}
      />
      {error && <p className="admin-notice admin-notice--error" role="alert">{error}</p>}
      <div className="integration-grid">
        {displayedProviders.map((provider) => {
          const secretNeedsEncryption = provider.fields.some((field) => (
            field.secret
            && values[provider.key]?.[field.key]?.trim()
            && !clearFields[provider.key]?.[field.key]
          ));
          return (
            <section className="admin-panel integration-card" key={provider.key}>
            <div className="admin-panel__heading integration-card__heading">
              <div>
                <h3>{provider.label}</h3><p>{provider.description}</p>
                {provider.usesEnvironment && <small className="integration-environment-status">Using server environment</small>}
              </div>
              <span className={`integration-status ${provider.hasAnyValue ? provider.enabled ? "is-enabled" : "is-disabled" : "is-not-configured"}`}>
                {provider.hasAnyValue ? provider.configured ? provider.enabled ? "Enabled" : "Disabled" : "Needs setup" : "Not configured"}
              </span>
            </div>
            <label className="integration-toggle">
              <input
                type="checkbox"
                checked={provider.enabled}
                disabled={Boolean(savingKey)}
                onChange={(event) => updateProvider(provider.key, (item) => ({
                      ...item,
                      enabled: event.target.checked,
                      ...(item.key === "recaptcha"
                        ? { settings: { ...item.settings, enabled: event.target.checked } }
                        : {}),
                    }))}
              />
              <span>{provider.enabled ? "Enabled" : "Disabled"}</span>
            </label>
            <div className="integration-fields">
              {provider.fields.map((field) => (
                <div className="admin-field" key={field.key}>
                  <label htmlFor={`integration-${provider.key}-${field.key}`}>{field.label}</label>
                  <input
                    id={`integration-${provider.key}-${field.key}`}
                    type={field.secret ? "password" : "text"}
                    autoComplete="off"
                    disabled={Boolean(savingKey)
                      || (provider.key === "recaptcha" && field.key === "secretKey" && !replaceSecret)}
                    value={values[provider.key]?.[field.key] || ""}
                    placeholder={field.secret
                      ? field.hasValue ? `${field.value} (blank keeps saved value)` : "No saved value"
                      : field.source === "environment" ? `${field.value} (from environment)` : ""}
                    onChange={(event) => {
                      const value = event.target.value;
                      markProviderDirty(provider.key);
                      setSavedProviders((current) => ({ ...current, [provider.key]: false }));
                      setValues((current) => ({
                        ...current,
                        [provider.key]: { ...current[provider.key], [field.key]: value },
                      }));
                      if (field.secret && value) {
                        setClearFields((current) => ({
                          ...current,
                          [provider.key]: { ...current[provider.key], [field.key]: false },
                        }));
                      }
                    }}
                  />
                  {provider.key === "recaptcha" && field.key === "secretKey" && (
                    <button
                      type="button"
                      className="admin-button admin-button--secondary"
                      disabled={Boolean(savingKey)}
                      onClick={() => {
                        setReplaceSecret((current) => !current);
                        setValues((current) => ({
                          ...current,
                          recaptcha: { ...current.recaptcha, secretKey: "" },
                        }));
                      }}
                    >
                      {replaceSecret ? "Cancel key replacement" : "Replace key"}
                    </button>
                  )}
                  {field.secret && field.hasDatabaseValue && (
                    <label className="integration-clear-field">
                      <input
                        type="checkbox"
                        disabled={Boolean(savingKey)}
                        checked={Boolean(clearFields[provider.key]?.[field.key])}
                        onChange={(event) => {
                          const clear = event.target.checked;
                          markProviderDirty(provider.key);
                          setSavedProviders((current) => ({ ...current, [provider.key]: false }));
                          setClearFields((current) => ({
                            ...current,
                            [provider.key]: { ...current[provider.key], [field.key]: clear },
                          }));
                          if (clear) {
                            setValues((current) => ({
                              ...current,
                              [provider.key]: { ...current[provider.key], [field.key]: "" },
                            }));
                          }
                        }}
                      />
                      Clear saved value and use environment fallback
                    </label>
                  )}
                  {field.source === "environment" && <small>Using the server environment fallback.</small>}
                </div>
              ))}
            </div>
            {secretNeedsEncryption && !encryptionKeyAvailable && (
              <p className="admin-notice admin-notice--error" role="alert">
                Server पर encryption key सेट नहीं है. Save करने से पहले server पर valid INTEGRATION_ENCRYPTION_KEY सेट करें।
              </p>
            )}
            {mode === "recaptcha" && provider.key === "recaptcha" && (
              <div className="integration-fields">
                <h4>Protected forms</h4>
                {[
                  ["adminLogin", "Admin login"],
                  ["customerLogin", "Customer login"],
                  ["customerSignup", "Customer signup"],
                  ["contactForm", "Contact form"],
                  ["newsletter", "Newsletter"],
                  ["checkout", "Checkout"],
                ].map(([key, label]) => (
                  <label className="integration-toggle" key={key}>
                    <input
                      type="checkbox"
                      disabled={Boolean(savingKey)}
                      checked={Boolean(provider.settings.forms[key])}
                      onChange={(event) => updateProvider("recaptcha", (item) => (
                        { ...item, settings: { ...item.settings, forms: { ...item.settings.forms, [key]: event.target.checked } } }
                      ))}
                    />
                    <span>{label}</span>
                  </label>
                ))}
                <h4>Score thresholds</h4>
                {[
                  ["adminLogin", "Admin login"],
                  ["customerForms", "Customer forms"],
                ].map(([key, label]) => (
                  <div className="admin-field" key={key}>
                    <span>{label} threshold</span>
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.01"
                      value={provider.settings.thresholds[key]}
                      disabled={Boolean(savingKey)}
                      aria-label={`${label} threshold slider`}
                      onChange={(event) => updateProvider("recaptcha", (item) => (
                        { ...item, settings: { ...item.settings, thresholds: { ...item.settings.thresholds, [key]: Number(event.target.value) } } }
                      ))}
                    />
                    <input
                      type="number"
                      min="0"
                      max="1"
                      step="0.01"
                      value={provider.settings.thresholds[key]}
                      disabled={Boolean(savingKey)}
                      aria-label={`${label} threshold value`}
                      onChange={(event) => {
                        const value = Number(event.target.value);
                        if (!Number.isFinite(value) || event.target.value === "") return;
                        updateProvider("recaptcha", (item) => (
                          { ...item, settings: { ...item.settings, thresholds: { ...item.settings.thresholds, [key]: Math.min(1, Math.max(0, value)) } } }
                        ));
                      }}
                    />
                    <small>Kam = kam strict</small>
                  </div>
                ))}
                <label className="integration-toggle">
                  <input
                    type="checkbox"
                    checked={Boolean(provider.settings.retryOnFirstFailure)}
                    disabled={Boolean(savingKey)}
                    onChange={(event) => updateProvider("recaptcha", (item) => (
                      { ...item, settings: { ...item.settings, retryOnFirstFailure: event.target.checked } }
                    ))}
                  />
                  <span>Retry on first failure</span>
                </label>
              </div>
            )}
            {testResults[provider.key] && (
              <p className={`integration-test-result${testResults[provider.key].ok ? " is-success" : " is-error"}`} role="status">
                {testResults[provider.key].message}
              </p>
            )}
            {savedProviders[provider.key] && (
              <p className="integration-test-result is-success" role="status">Saved</p>
            )}
            <div className="integration-card__actions">
              <button
                type="button"
                className="admin-button admin-button--secondary"
                disabled={Boolean(savingKey || testingKey)}
                onClick={() => testConnection(provider)}
              >
                {testingKey === provider.key ? "Testing…" : "Test connection"}
              </button>
              <button
                type="button"
                className="admin-button admin-button--primary"
                disabled={Boolean(savingKey || testingKey)}
                onClick={() => save(provider)}
              >
                {savingKey === provider.key ? "Saving…" : "Save changes"}
              </button>
              <span className="integration-updated">
                Last updated: {provider.updatedAt ? new Date(provider.updatedAt).toLocaleString() : "—"}
              </span>
            </div>
            </section>
          );
        })}
      </div>
      {mode === "recaptcha" && <p className="integration-security-note">
        Set <code>INTEGRATION_ENCRYPTION_KEY</code> on the server before saving database secrets. Google Analytics and Search Console values remain compatible with existing SEO settings.
      </p>}
      {mode === "recaptcha" && <section className="admin-panel">
        <div className="admin-panel__heading"><div><h3>Recent checks</h3><p>Latest 20 reCAPTCHA results. Tokens and secrets are never stored.</p></div></div>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead><tr><th>Form</th><th>Score</th><th>Result</th><th>Reason</th><th>Time</th></tr></thead>
            <tbody>
              {recentChecks.length ? recentChecks.map((check) => (
                <tr key={check._id}>
                  <td data-label="Form">{check.form}</td>
                  <td data-label="Score">{Number.isFinite(check.score) ? Number(check.score).toFixed(2) : "—"}</td>
                  <td data-label="Result">{check.skipped ? "Skipped" : check.success ? "Passed" : "Failed"}</td>
                  <td data-label="Reason">{check.reason}</td>
                  <td data-label="Time">{check.createdAt ? new Date(check.createdAt).toLocaleString() : "—"}</td>
                </tr>
              )) : <tr><td colSpan="5">No checks recorded yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>}
    </>
  );
}

function EmailsPage({ notify, onDirtyChange = () => {}, saveActionRef }) {
  const [items, setItems] = useState([]);
  const [typeDefs, setTypeDefs] = useState([]);
  const [adminNotifyEmail, setAdminNotifyEmail] = useState("");
  const [emailToggles, setEmailToggles] = useState({});
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [confirmState, setConfirmState] = useState(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [resendingId, setResendingId] = useState("");
  const [summaryBusy, setSummaryBusy] = useState(false);
  const settingsLoadedRef = useRef(false);

  async function load() {
    setLoading(true);
    try {
      const q = new URLSearchParams({ page: String(page), limit: "20" });
      if (statusFilter) q.set("status", statusFilter);
      const data = await api(`/api/admin/emails?${q}`);
      setItems(data.items || []);
      setTotal(data.total || 0);
      setPages(data.pages || 1);
      setTypeDefs(data.typeDefinitions || []);
      if (!settingsLoadedRef.current) {
        setAdminNotifyEmail(data.settings?.adminNotifyEmail || "");
        setEmailToggles(data.settings?.emailToggles || {});
        settingsLoadedRef.current = true;
      }
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { load(); }, [page, statusFilter]);

  async function saveSettings(nextEmail = adminNotifyEmail, nextToggles = emailToggles) {
    setSaving(true);
    try {
      const res = await api("/api/admin/emails/settings", {
        method: "PUT",
        body: JSON.stringify({ adminNotifyEmail: nextEmail, emailToggles: nextToggles }),
      });
      setAdminNotifyEmail(res.settings?.adminNotifyEmail || "");
      setEmailToggles(res.settings?.emailToggles || nextToggles);
      onDirtyChange(false);
      notify("Email settings saved.");
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setSaving(false);
    }
    useSettingsSaveAction(saveActionRef, () => saveSettings());
  }

  function toggleType(key) {
    const next = { ...emailToggles, [key]: !(emailToggles[key] !== false) };
    setEmailToggles(next);
    onDirtyChange(true);
  }

  async function resendEmail(id) {
    setResendingId(id);
    try {
      await api(`/api/admin/emails/${id}/resend`, { method: "POST" });
      notify("Email resent successfully.");
      load();
    } catch (err) {
      notify(err.message, "error");
      load();
    } finally {
      setResendingId("");
    }
  }

  async function sendLowStockSummary() {
    setSummaryBusy(true);
    try {
      const res = await api("/api/admin/emails/low-stock-summary", { method: "POST" });
      if (res.count === 0) notify(res.message || "No low-stock items.");
      else if (res.skipped) notify(res.error || "Low-stock summary email is disabled.", "error");
      else if (res.ok) notify(`Low-stock summary sent (${res.count} items).`);
      else notify(res.error || "Summary logged as failed.", "error");
      load();
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setSummaryBusy(false);
    }
  }

  return (
    <>
      <SectionHeading
        title="Emails"
        description="Configure Resend emails and delivery logs. Low-stock summaries also run daily at 08:30 IST."
        action={<button type="button" className="admin-button admin-button--secondary" disabled={summaryBusy} onClick={sendLowStockSummary}>{summaryBusy ? "Sending…" : "Send low-stock summary"}</button>}
      />

      <div className="admin-overview-grid">
        <section className="admin-panel">
          <div className="admin-panel__heading"><div><h3>Admin notify email</h3><p>Receives new order, cancel/return, and low stock emails</p></div></div>
          <div className="admin-form-stack">
            <label className="admin-field">
              ADMIN_NOTIFY_EMAIL override
              <input type="email" maxLength="254" value={adminNotifyEmail} disabled={saving} onChange={(e) => { setAdminNotifyEmail(e.target.value); onDirtyChange(true); }} placeholder="admin@mitrashop.in" />
              <small className="settings-field-counter">{adminNotifyEmail.length}/254 characters</small>
            </label>
          </div>
        </section>

        <section className="admin-panel">
          <div className="admin-panel__heading"><div><h3>Email type toggles</h3><p>Turn transactional email types on or off. Event-level email switches under Notifications also apply.</p></div></div>
          <DataTable
            headers={["Email type", "Enabled"]}
            rows={typeDefs.map((def) => (
              <tr key={def.key}>
                <td data-label="Email type"><strong>{def.label}</strong></td>
                <td data-label="Enabled">
                  <input type="checkbox" disabled={saving} checked={emailToggles[def.key] !== false} onChange={() => toggleType(def.key)} aria-label={def.label} />
                </td>
              </tr>
            ))}
          />
        </section>
      </div>
      <div className="admin-modal__actions settings-email-save">
        <button type="button" className="admin-button admin-button--primary" disabled={saving} onClick={() => saveSettings()}>
          {saving ? "Saving…" : "Save changes"}
        </button>
      </div>

      <section className="admin-panel" style={{ marginTop: "20px" }}>
        <div className="admin-toolbar">
          <select aria-label="Filter email status" value={statusFilter} onChange={(e) => { setPage(1); setStatusFilter(e.target.value); }}>
            <option value="">All statuses</option>
            <option value="sent">Sent</option>
            <option value="failed">Failed</option>
            <option value="skipped">Skipped</option>
          </select>
        </div>
        {loading ? <div className="admin-loading"><span className="admin-spinner" /> Loading email logs…</div> : (
          <DataTable
            headers={["Recipient", "Subject", "Type", "Status", "Time", "Action"]}
            rows={items.map((item) => (
              <tr key={item._id}>
                <td data-label="Recipient"><strong>{item.to}</strong></td>
                <td data-label="Subject">{item.subject}{item.error ? <small style={{ display: "block", color: "#b91c1c" }}>{item.error}</small> : null}</td>
                <td data-label="Type">{item.type}</td>
                <td data-label="Status"><StatusPill status={item.status} /></td>
                <td data-label="Time">{dateText(item.lastAttemptAt || item.createdAt)}</td>
                <td data-label="Action">
                  {item.canResend ? (
                    <button type="button" className="admin-inline-button" disabled={resendingId === item._id} onClick={() => resendEmail(item._id)}>
                      {resendingId === item._id ? "Resending…" : "Resend"}
                    </button>
                  ) : item.status === "failed" && item.type === "password_reset" ? (
                    <span title="Ask the customer to request a new reset code.">Request new code</span>
                  ) : "—"}
                </td>
              </tr>
            ))}
            emptyText="No emails logged yet."
          />
        )}
        {!loading && <div className="admin-pagination"><span>{total} log(s) · Page {page} of {pages}</span><div><button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</button><button type="button" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>Next</button></div></div>}
      </section>
    </>
  );
}

function SeoPage({ notify, onDirtyChange = () => {}, saveActionRef }) {
  const [settings, setSettings] = useState(createDefaultSeoSettings);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    api("/api/admin/seo")
      .then(({ settings: loadedSettings }) => {
        if (active) setSettings({ ...createDefaultSeoSettings(), ...loadedSettings });
      })
      .catch((loadError) => { if (active) setError(loadError.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  function updatePage(path, field, value) {
    onDirtyChange(true);
    setSettings((current) => ({
      ...current,
      pages: current.pages.map((page) => page.path === path ? { ...page, [field]: value } : page),
    }));
  }

  async function save(event) {
    event?.preventDefault();
    const parsed = seoSettingsSchema.safeParse(settings);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || "Check the SEO settings and try again.");
      return;
    }
    useSettingsSaveAction(saveActionRef, () => save());
    setSaving(true);
    setError("");
    try {
      const result = await api("/api/admin/seo", { method: "PUT", body: JSON.stringify(parsed.data) });
      setSettings({ ...createDefaultSeoSettings(), ...result.settings });
      onDirtyChange(false);
      notify("SEO settings saved.");
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <div className="admin-loading"><span className="admin-spinner" /> Loading SEO settings…</div>;

  return (
    <>
      <SectionHeading title="SEO" description="Manage search metadata, social sharing defaults, analytics, and verification." />
      {error && <p className="admin-notice admin-notice--error" role="alert">{error}</p>}
      <form className="admin-form-stack" onSubmit={save}>
        <section className="admin-panel">
          <div className="admin-panel__heading"><div><h3>Global settings</h3><p>Defaults apply when a page or article has no custom metadata.</p></div></div>
          <div className="admin-form-grid seo-global-grid">
            <label className="admin-field">Site title
              <input maxLength="120" disabled={saving} value={settings.siteTitle} onChange={(event) => { setSettings((current) => ({ ...current, siteTitle: event.target.value })); onDirtyChange(true); }} required />
              <small className="settings-field-counter">{settings.siteTitle.length}/120 characters</small>
            </label>
            <label className="admin-field">Default share image
              <input maxLength="2048" disabled={saving} value={settings.defaultShareImage} onChange={(event) => { setSettings((current) => ({ ...current, defaultShareImage: event.target.value })); onDirtyChange(true); }} placeholder="https://… or /image.png" />
              <small className="settings-field-counter">{settings.defaultShareImage.length}/2048 characters</small>
            </label>
            <label className="admin-field admin-field--full">Default description
              <textarea rows="3" maxLength="320" disabled={saving} value={settings.defaultDescription} onChange={(event) => { setSettings((current) => ({ ...current, defaultDescription: event.target.value })); onDirtyChange(true); }} />
              <small className="settings-field-counter">{settings.defaultDescription.length}/320 characters</small>
            </label>
            <label className="admin-field">Google Analytics ID
              <input maxLength="30" disabled={saving} value={settings.googleAnalyticsId || ""} onChange={(event) => { setSettings((current) => ({ ...current, googleAnalyticsId: event.target.value })); onDirtyChange(true); }} placeholder="G-XXXXXXXXXX" />
              <small className="settings-field-counter">{(settings.googleAnalyticsId || "").length}/30 characters</small>
            </label>
            <label className="admin-field">Search Console verification code
              <input maxLength="256" disabled={saving} value={settings.googleSearchConsoleCode || ""} onChange={(event) => { setSettings((current) => ({ ...current, googleSearchConsoleCode: event.target.value })); onDirtyChange(true); }} />
              <small className="settings-field-counter">{(settings.googleSearchConsoleCode || "").length}/256 characters</small>
            </label>
          </div>
        </section>
        <section className="admin-panel">
          <div className="admin-panel__heading"><div><h3>Sitemap and robots</h3><p>Check that search crawlers can access these endpoints.</p></div></div>
          <div className="settings-crawler-status">
            <a href="/sitemap.xml" target="_blank" rel="noreferrer"><strong>sitemap.xml</strong><span>Available</span></a>
            <a href="/robots.txt" target="_blank" rel="noreferrer"><strong>robots.txt</strong><span>Available</span></a>
          </div>
        </section>
        <section className="admin-panel">
          <div className="admin-panel__heading"><div><h3>Pages</h3><p>Leave a field empty to use its built-in page metadata.</p></div></div>
          <div className="seo-page-list">
            {settings.pages.map((page) => (
              <details key={page.path} className="seo-page-item">
                <summary>
                  <span><strong>{page.label}</strong><small>{page.path}</small></span>
                  {(!page.metaTitle || !page.metaDescription) && <span className="seo-missing-badge">Missing</span>}
                </summary>
                <div className="seo-page-item__fields">
                  <label className="admin-field">Meta title
                    <input maxLength="60" disabled={saving} value={page.metaTitle} onChange={(event) => updatePage(page.path, "metaTitle", event.target.value)} />
                    <small className="settings-field-counter">{page.metaTitle.length}/60 characters</small>
                  </label>
                  <label className="admin-field">Meta description
                    <textarea rows="3" maxLength="160" disabled={saving} value={page.metaDescription} onChange={(event) => updatePage(page.path, "metaDescription", event.target.value)} />
                    <small className="settings-field-counter">{page.metaDescription.length}/160 characters</small>
                  </label>
                </div>
              </details>
            ))}
          </div>
        </section>
        <div className="admin-seo-save"><button type="submit" className="admin-button admin-button--primary" disabled={saving}>{saving ? "Saving…" : "Save changes"}</button></div>
      </form>
    </>
  );
}

function StoreProfilePage({ notify, onDirtyChange = () => {}, saveActionRef }) {
  const [settings, setSettings] = useState({
    storeName: "Mitra Shop",
    contactEmail: "",
    phone: "",
    address: "",
    logo: "",
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api("/api/admin/settings/store-profile")
      .then(({ settings: loadedSettings }) => setSettings((current) => ({ ...current, ...loadedSettings })))
      .catch((loadError) => setError(loadError.message))
      .finally(() => setLoading(false));
  }, []);

  function updateField(field, value) {
    setSettings((current) => ({ ...current, [field]: value }));
    onDirtyChange(true);
  }

  async function save(event) {
    event?.preventDefault();
    setSaving(true);
    setError("");
    try {
      const result = await api("/api/admin/settings/store-profile", {
        method: "PUT",
        body: JSON.stringify(settings),
      });
      setSettings(result.settings);
      onDirtyChange(false);
      notify("Store profile saved.");
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSaving(false);
    }
    useSettingsSaveAction(saveActionRef, () => save());
  }

  if (loading) return <div className="admin-loading"><span className="admin-spinner" /> Loading store profile…</div>;
  return (
    <>
      {error && <p className="admin-notice admin-notice--error" role="alert">{error}</p>}
      <form className="admin-panel admin-form-stack" onSubmit={save}>
        <div className="admin-panel__heading"><div><h3>Store profile</h3><p>Keep your store contact and identity details together.</p></div></div>
        <div className="admin-form-grid">
          <label className="admin-field">Store name
            <input maxLength="120" disabled={saving} value={settings.storeName} onChange={(event) => updateField("storeName", event.target.value)} required />
            <small className="settings-field-counter">{settings.storeName.length}/120 characters</small>
          </label>
          <label className="admin-field">Contact email
            <input type="email" maxLength="254" disabled={saving} value={settings.contactEmail} onChange={(event) => updateField("contactEmail", event.target.value)} />
            <small className="settings-field-counter">{settings.contactEmail.length}/254 characters</small>
          </label>
          <label className="admin-field">Phone
            <input type="tel" maxLength="40" disabled={saving} value={settings.phone} onChange={(event) => updateField("phone", event.target.value)} />
            <small className="settings-field-counter">{settings.phone.length}/40 characters</small>
          </label>
          <label className="admin-field">Logo URL
            <input maxLength="2048" disabled={saving} value={settings.logo} onChange={(event) => updateField("logo", event.target.value)} placeholder="https://… or /logo.png" />
            <small className="settings-field-counter">{settings.logo.length}/2048 characters</small>
          </label>
          <label className="admin-field admin-field--full">Address
            <textarea rows="3" maxLength="1000" disabled={saving} value={settings.address} onChange={(event) => updateField("address", event.target.value)} />
            <small className="settings-field-counter">{settings.address.length}/1000 characters</small>
          </label>
        </div>
        <div className="admin-modal__actions settings-profile-save">
          <button type="submit" className="admin-button admin-button--primary" disabled={saving}>
            {saving ? "Saving…" : "Save changes"}
          </button>
        </div>
      </form>
    </>
  );
}

const settingsTabGroups = [
  { label: "", tabs: [["general", "General", "store"]] },
  { label: "Security and spam", tabs: [["recaptcha", "reCAPTCHA", "security"]] },
  { label: "Integrations", tabs: [["integrations", "Integrations", "integrations"]] },
  { label: "", tabs: [["seo", "SEO", "seo"]] },
  { label: "Communication", tabs: [["emails", "Emails", "mail"], ["notifications", "Notifications", "bell"]] },
  { label: "Data & safety", tabs: [["backup", "Backup & restore", "download"], ["clear-data", "Clear data", "security"]] },
];

function SettingsPage({ tab, notify }) {
  const router = useRouter();
  const [unsaved, setUnsaved] = useState(false);
  const [savingChanges, setSavingChanges] = useState(false);
  const [discardKey, setDiscardKey] = useState(0);
  const saveActionRef = useRef(null);
  const previousTabRef = useRef(tab);
  const confirmedNavigationRef = useRef(false);
  const [pendingLeaveTarget, setPendingLeaveTarget] = useState("");
  const tabPath = (key) => `/admin/settings/${key}`;
  const activeTab = settingsTabGroups.flatMap((group) => group.tabs).find(([key]) => key === tab)
    || ["general", "General"];

  useEffect(() => {
    function guardNavigation(event) {
      const anchor = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!anchor || !unsaved || anchor.target === "_blank") return;
      const destination = new URL(anchor.href, window.location.href);
      if (destination.origin !== window.location.origin || destination.pathname === window.location.pathname) return;
      event.preventDefault();
      event.stopPropagation();
      setPendingLeaveTarget(`${destination.pathname}${destination.search}${destination.hash}`);
    }
    document.addEventListener("click", guardNavigation, true);
    return () => document.removeEventListener("click", guardNavigation, true);
  }, [unsaved]);

  useEffect(() => {
    const previousTab = previousTabRef.current;
    if (previousTab === tab) return;
    if (unsaved && !confirmedNavigationRef.current) {
      setPendingLeaveTarget(tabPath(tab));
      router.replace(tabPath(previousTab));
      return;
    }
    confirmedNavigationRef.current = false;
    previousTabRef.current = tab;
    setUnsaved(false);
  }, [tab, unsaved, router]);

  useEffect(() => {
    if (!unsaved) return undefined;
    const warnBeforeUnload = (event) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warnBeforeUnload);
    return () => window.removeEventListener("beforeunload", warnBeforeUnload);
  }, [unsaved]);

  async function saveChanges() {
    if (!unsaved || savingChanges || !saveActionRef.current) return;
    setSavingChanges(true);
    try {
      await saveActionRef.current();
    } finally {
      setSavingChanges(false);
    }
  }

  function discardChanges() {
    if (!unsaved) return;
    setUnsaved(false);
    setDiscardKey((current) => current + 1);
  }

  return (
    <>
      <div className="settings-layout">
        <nav className="settings-tabs" aria-label="Settings tabs">
          {settingsTabGroups.map((group) => (
            <div className="settings-tabs__group" key={group.label || group.tabs[0][0]}>
              {group.label && <h3>{group.label}</h3>}
              {group.tabs.map(([key, label, icon]) => (
                <a
                  href={tabPath(key)}
                  key={key}
                  className={key === activeTab[0] ? "is-active" : ""}
                  aria-current={key === activeTab[0] ? "page" : undefined}
                >
                  <LineIcon name={icon} /><span>{label}</span>
                </a>
              ))}
            </div>
          ))}
        </nav>
        <div className="settings-content">
          <div className="settings-content__tab" key={discardKey}>
            {tab === "general" && <StoreProfilePage notify={notify} onDirtyChange={setUnsaved} saveActionRef={saveActionRef} />}
            {tab === "recaptcha" && <IntegrationsPage mode="recaptcha" notify={notify} onDirtyChange={setUnsaved} saveActionRef={saveActionRef} />}
            {tab === "integrations" && <IntegrationsPage mode="third-party" notify={notify} onDirtyChange={setUnsaved} saveActionRef={saveActionRef} />}
            {tab === "seo" && <SeoPage notify={notify} onDirtyChange={setUnsaved} saveActionRef={saveActionRef} />}
            {tab === "emails" && <EmailsPage notify={notify} onDirtyChange={setUnsaved} saveActionRef={saveActionRef} />}
            {tab === "notifications" && <NotificationsPage notify={notify} onDirtyChange={setUnsaved} saveActionRef={saveActionRef} />}
            {tab === "backup" && <BackupRestorePanel notify={notify} />}
            {tab === "clear-data" && <ClearDataPanel notify={notify} />}
          </div>
          <div className="settings-save-bar">
            <div className="settings-save-bar__status" aria-live="polite">{unsaved ? "Unsaved changes" : ""}</div>
            <div className="settings-save-bar__actions">
              <button type="button" className="admin-button admin-button--secondary" disabled={!unsaved || savingChanges} onClick={discardChanges}>Discard</button>
              <button type="button" className="admin-button admin-button--primary" disabled={!unsaved || savingChanges || !saveActionRef.current} onClick={saveChanges}>
                {savingChanges ? "Saving…" : "Save changes"}
              </button>
            </div>
          </div>
        </div>
      </div>
      <AdminConfirmModal
        open={Boolean(pendingLeaveTarget)}
        title="Unsaved changes"
        message="Leave this settings tab without saving your changes?"
        confirmLabel="Leave"
        onCancel={() => setPendingLeaveTarget("")}
        onConfirm={() => {
          const target = pendingLeaveTarget;
          setPendingLeaveTarget("");
          confirmedNavigationRef.current = true;
          setUnsaved(false);
          if (target) router.push(target);
        }}
      />
    </>
  );
}

export function AdminSection({ section, tab }) {
  const [toast, setToast] = useState(null);
  const notify = (message, type = "success") => setToast({ message, type });
  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(null), 3600);
    return () => clearTimeout(timer);
  }, [toast]);
  let content;
  if (section === "products") content = <ProductsPage type="product" notify={notify} />;
  else if (section === "projects") content = <ProductsPage type="project" notify={notify} />;
  else if (section === "inventory") content = <InventoryPage notify={notify} />;
  else if (section === "categories") content = <CategoriesPage notify={notify} />;
  else if (section === "articles") content = <ArticlesPage notify={notify} />;
  else if (section === "media") content = <MediaPage notify={notify} />;
  else if (section === "orders") content = <OrdersPage notify={notify} />;
  else if (section === "customers") content = <CustomersPage />;
  else if (section === "notifications") content = <NotificationsPage notify={notify} />;
  else if (section === "emails") content = <EmailsPage notify={notify} />;
  else if (section === "integrations") content = <IntegrationsPage notify={notify} />;
  else if (section === "seo") content = <SeoPage notify={notify} />;
  else if (section === "analytics") content = <AnalyticsPage />;
  else if (section === "settings") content = <SettingsPage tab={tab} notify={notify} />;
  else if (section === "help") content = <HelpGuidePage />;
  else content = <DashboardPage />;
  return <>{content}<Toast toast={toast} dismiss={() => setToast(null)} /></>;
}
