"use client";

import { useEffect, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { adminLoginSchema, categorySchema, productSchema } from "./lib/adminSchemas.js";

const navigation = [
  ["dashboard", "Overview", "▦", "/admin"],
  ["products", "Products", "▣", "/admin/products"],
  ["projects", "Ready-made projects", "◇", "/admin/projects"],
  ["categories", "Categories", "▤", "/admin/categories"],
  ["orders", "Orders", "▧", "/admin/orders"],
  ["customers", "Customers", "♙", "/admin/customers"],
];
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
  if (!response.ok) throw new Error(result.error || `Request failed (${response.status}).`);
  return result;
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
  const active = navigation.find(([key, , , href]) => key === "dashboard" ? pathname === href : pathname.startsWith(href))?.[0] || "dashboard";
  const title = navigation.find(([key]) => key === active)?.[1] || "Admin";

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(null), 3600);
    return () => window.clearTimeout(timer);
  }, [toast]);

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
        <p className="admin-nav-label">WORKSPACE</p>
        <nav className="admin-nav" aria-label="Admin navigation">
          {navigation.map(([key, label, icon, href]) => (
            <a key={key} href={href} className={active === key ? "is-active" : ""} onClick={() => setDrawerOpen(false)}>
              <span className="admin-nav__icon" aria-hidden="true">{icon}</span><span>{label}</span>
            </a>
          ))}
        </nav>
        <div className="admin-sidebar__bottom"><span className="admin-avatar">A</span><div><strong>Store admin</strong><small>Administrator</small></div></div>
      </aside>
      <div className="admin-main">
        <header className="admin-topbar">
          <button className="admin-menu-button" type="button" aria-label="Open navigation" onClick={() => setDrawerOpen(true)}>☰</button>
          <div><p>MITRA SHOP / ADMIN</p><h1>{title}</h1></div>
          <button className="admin-logout" type="button" onClick={logout}>Sign out <span aria-hidden="true">↗</span></button>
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
      await api("/api/admin/auth/login", { method: "POST", body: JSON.stringify(parsed.data) });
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
        <button className="admin-button admin-button--primary admin-login-submit" type="submit" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
        <p className="admin-login-footnote">Authorized store administrators only.</p>
      </form>
    </main>
  );
}

function SectionHeading({ title, description, action }) {
  return <div className="admin-section-heading"><div><span className="admin-eyebrow">STORE MANAGEMENT</span><h2>{title}</h2><p>{description}</p></div>{action}</div>;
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

function DataTable({ headers, rows, emptyText = "No records found." }) {
  if (!rows.length) return <EmptyState>{emptyText}</EmptyState>;
  return (
    <div className="admin-table-wrap">
      <table className="admin-table">
        <thead><tr>{headers.map((header) => <th key={header}>{header}</th>)}</tr></thead>
        <tbody>{rows}</tbody>
      </table>
    </div>
  );
}

function DashboardPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    api("/api/admin/dashboard").then(setData).catch((err) => setError(err.message));
  }, []);
  if (error) return <p className="admin-notice admin-notice--error" role="alert">{error}</p>;
  if (!data) return <div className="admin-loading"><span className="admin-spinner" /> Loading dashboard…</div>;
  return (
    <>
      <SectionHeading title="Store overview" description="A quick look at today’s shop activity." />
      <div className="admin-metrics">
        <MetricCard label="Orders today" value={data.todayOrders} note="Placed since midnight" icon="▧" />
        <MetricCard label="Total revenue" value={money(data.revenue)} note="Excludes cancelled orders" icon="₹" />
        <MetricCard label="Pending orders" value={data.pendingOrders} note="Awaiting completion" icon="◷" />
        <MetricCard label="Low stock" value={data.lowStock} note="Published items below 5" icon="!" />
        <MetricCard label="New customers" value={data.newCustomers} note="Joined today" icon="♙" />
      </div>
      <section className="admin-panel">
        <div className="admin-panel__heading"><div><h3>Latest orders</h3><p>Most recent customer orders</p></div><a className="admin-text-link" href="/admin/orders">All orders <span>→</span></a></div>
        <DataTable headers={["Order", "Customer", "Date", "Total", "Status"]} rows={data.latestOrders.map((order) => <tr key={order._id}><td data-label="Order"><strong>#{order.orderId}</strong></td><td data-label="Customer"><span>{order.customer?.fullName}</span><small>{order.customer?.email}</small></td><td data-label="Date">{dateText(order.createdAt)}</td><td data-label="Total">{money(order.total)}</td><td data-label="Status"><StatusPill status={order.status} /></td></tr>)} emptyText="New orders will appear here." />
      </section>
    </>
  );
}

const emptyProduct = (type = "product") => ({
  name: "", slug: "", description: "", images: [], price: "", mrp: "", stock: 0,
  category: "", brand: "", type, level: type === "project" ? "Beginner" : "",
  included: [], featured: false, status: "draft", rating: 0, reviews: 0, badge: "",
});
const emptyCategory = () => ({ name: "", slug: "", parent: null, image: "", description: "", order: 0, active: true });

function flattenCategories(categories, depth = 0, result = []) {
  categories.forEach((category) => {
    result.push({ ...category, depth });
    flattenCategories(category.subcategories || [], depth + 1, result);
  });
  return result;
}

function ProductEditor({ item, type, categories, onClose, onSaved, notify }) {
  const [form, setForm] = useState(item ? {
    ...emptyProduct(type),
    ...item,
    category: item.category?._id || item.category || "",
    images: item.images || [],
    mrp: item.mrp ?? "",
    included: item.included || [],
  } : emptyProduct(type));
  const [includedInput, setIncludedInput] = useState((item?.included || []).join(", "));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const allCategories = flattenCategories(categories);

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function uploadImage(file) {
    setBusy(true);
    setError("");
    try {
      const signature = await api("/api/admin/upload-signature", { method: "POST" });
      const payload = new FormData();
      payload.append("file", file);
      payload.append("api_key", signature.apiKey);
      payload.append("timestamp", String(signature.timestamp));
      payload.append("folder", signature.folder);
      payload.append("signature", signature.signature);
      const response = await fetch(`https://api.cloudinary.com/v1_1/${signature.cloudName}/image/upload`, { method: "POST", body: payload });
      const result = await response.json();
      if (!response.ok || !result.secure_url) throw new Error(result.error?.message || "Image upload failed.");
      update("images", [...form.images, result.secure_url]);
      notify("Image uploaded.", "success");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function submit(event) {
    event.preventDefault();
    const payload = { ...form, type, included: includedInput.split(",").map((value) => value.trim()).filter(Boolean) };
    const parsed = productSchema.safeParse(payload);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || "Please correct the form.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const route = item ? `/api/admin/products/${item._id}` : "/api/admin/products";
      await api(route, { method: item ? "PATCH" : "POST", body: JSON.stringify(parsed.data) });
      notify(item ? "Product updated." : "Product created.", "success");
      onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="admin-modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <form className="admin-modal admin-modal--wide" onSubmit={submit}>
        <div className="admin-modal__heading"><div><span className="admin-eyebrow">{type === "project" ? "PROJECT CATALOG" : "PRODUCT CATALOG"}</span><h2>{item ? "Edit item" : "Add item"}</h2></div><button type="button" className="admin-icon-button" onClick={onClose} aria-label="Close">×</button></div>
        {error && <p className="admin-form-error" role="alert">{error}</p>}
        <div className="admin-form-grid">
          <label className="admin-field">Name<input value={form.name} onChange={(event) => { update("name", event.target.value); if (!item) update("slug", slugify(event.target.value)); }} required /></label>
          <label className="admin-field">Slug<input value={form.slug} onChange={(event) => update("slug", slugify(event.target.value))} required /></label>
          <label className="admin-field">Category<select value={form.category} onChange={(event) => update("category", event.target.value)} required><option value="">Select category</option>{allCategories.map((category) => <option key={category._id} value={category._id}>{`${"— ".repeat(category.depth)}${category.name}`}</option>)}</select></label>
          <label className="admin-field">Brand<input value={form.brand} onChange={(event) => update("brand", event.target.value)} /></label>
          <label className="admin-field">Price (₹)<input type="number" min="0" step="0.01" value={form.price} onChange={(event) => update("price", event.target.value)} required /></label>
          <label className="admin-field">MRP (₹)<input type="number" min="0" step="0.01" value={form.mrp} onChange={(event) => update("mrp", event.target.value)} /></label>
          <label className="admin-field">Stock<input type="number" min="0" step="1" value={form.stock} onChange={(event) => update("stock", event.target.value)} required /></label>
          <label className="admin-field">Status<select value={form.status} onChange={(event) => update("status", event.target.value)}><option value="draft">Draft</option><option value="published">Published</option></select></label>
          {type === "project" && <>
            <label className="admin-field">Level<select value={form.level} onChange={(event) => update("level", event.target.value)}><option>Beginner</option><option>Intermediate</option><option>Advanced</option></select></label>
            <label className="admin-field admin-field--full">Included items<input value={includedInput} onChange={(event) => setIncludedInput(event.target.value)} placeholder="Hardware kit, code, PDF guide" /><small>Separate items with commas.</small></label>
          </>}
          <label className="admin-field admin-field--full">Description<textarea rows="3" value={form.description} onChange={(event) => update("description", event.target.value)} /></label>
          <div className="admin-field admin-field--full"><span className="admin-label">Images</span><div className="admin-upload-row"><label className="admin-upload-button">Upload image<input type="file" accept="image/*" disabled={busy} onChange={(event) => event.target.files?.[0] && uploadImage(event.target.files[0])} /></label><small>Uploads are signed and stored in Cloudinary.</small></div><div className="admin-image-list">{form.images.map((image, index) => <div key={`${image}-${index}`}><img src={image.startsWith("http") ? image : `https://images.unsplash.com/${image}?auto=format&fit=crop&w=120&q=80`} alt="" /><span>{image}</span><button type="button" onClick={() => update("images", form.images.filter((_, imageIndex) => imageIndex !== index))} aria-label="Remove image">×</button></div>)}</div></div>
          <label className="admin-check"><input type="checkbox" checked={Boolean(form.featured)} onChange={(event) => update("featured", event.target.checked)} /> Feature on storefront</label>
        </div>
        <div className="admin-modal__actions"><button type="button" className="admin-button admin-button--secondary" onClick={onClose}>Cancel</button><button type="submit" className="admin-button admin-button--primary" disabled={busy}>{busy ? "Saving…" : "Save item"}</button></div>
      </form>
    </div>
  );
}

function CategoryEditor({ item, categories, onClose, onSaved, notify }) {
  const [form, setForm] = useState(item ? {
    ...item, parent: item.parent?._id || item.parent || null,
  } : emptyCategory());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  function update(field, value) { setForm((current) => ({ ...current, [field]: value })); }
  async function submit(event) {
    event.preventDefault();
    const parsed = categorySchema.safeParse(form);
    if (!parsed.success) { setError(parsed.error.issues[0]?.message || "Please correct the form."); return; }
    setBusy(true); setError("");
    try {
      await api(item ? `/api/admin/categories/${item._id}` : "/api/admin/categories", {
        method: item ? "PATCH" : "POST", body: JSON.stringify(parsed.data),
      });
      notify(item ? "Category updated." : "Category created.", "success");
      onSaved();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  return (
    <div className="admin-modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <form className="admin-modal" onSubmit={submit}>
        <div className="admin-modal__heading"><div><span className="admin-eyebrow">CATALOG STRUCTURE</span><h2>{item ? "Edit category" : "Add category"}</h2></div><button type="button" className="admin-icon-button" onClick={onClose} aria-label="Close">×</button></div>
        {error && <p className="admin-form-error" role="alert">{error}</p>}
        <div className="admin-form-stack">
          <label className="admin-field">Name<input value={form.name} onChange={(event) => { update("name", event.target.value); if (!item) update("slug", slugify(event.target.value)); }} required /></label>
          <label className="admin-field">Slug<input value={form.slug} onChange={(event) => update("slug", slugify(event.target.value))} required /></label>
          <label className="admin-field">Parent category<select value={form.parent || ""} onChange={(event) => update("parent", event.target.value || null)}><option value="">Top-level category</option>{categories.filter((category) => category._id !== item?._id).map((category) => <option key={category._id} value={category._id}>{category.name}</option>)}</select></label>
          <label className="admin-field">Image URL or asset id<input value={form.image} onChange={(event) => update("image", event.target.value)} placeholder="photo-id or https://…" /></label>
          <label className="admin-field">Description<textarea rows="3" value={form.description} onChange={(event) => update("description", event.target.value)} /></label>
          <label className="admin-field">Order<input type="number" min="0" step="1" value={form.order} onChange={(event) => update("order", event.target.value)} /></label>
          <label className="admin-check"><input type="checkbox" checked={Boolean(form.active)} onChange={(event) => update("active", event.target.checked)} /> Active on storefront</label>
        </div>
        <div className="admin-modal__actions"><button type="button" className="admin-button admin-button--secondary" onClick={onClose}>Cancel</button><button type="submit" className="admin-button admin-button--primary" disabled={busy}>{busy ? "Saving…" : "Save category"}</button></div>
      </form>
    </div>
  );
}

function ProductsPage({ type, notify }) {
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [editor, setEditor] = useState(undefined);
  const title = type === "project" ? "Ready-made projects" : "Products";

  async function load() {
    setLoading(true); setError("");
    try {
      const query = new URLSearchParams({ page: String(page), limit: "10", type, search, ...(category ? { category } : {}), ...(status ? { status } : {}) });
      const [productResult, categoryResult] = await Promise.all([
        api(`/api/admin/products?${query}`),
        api("/api/admin/categories"),
      ]);
      setItems(productResult.items); setPages(productResult.pages); setCategories(categoryResult.items);
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, [page, type, search, category, status]);

  async function remove(item) {
    if (!window.confirm(`Delete "${item.name}"? This cannot be undone.`)) return;
    try {
      await api(`/api/admin/products/${item._id}`, { method: "DELETE" });
      notify("Product deleted.", "success"); load();
    } catch (err) { notify(err.message, "error"); }
  }
  async function toggleStatus(item) {
    const next = item.status === "published" ? "draft" : "published";
    if (!window.confirm(`${next === "draft" ? "Hide" : "Publish"} "${item.name}"?`)) return;
    try {
      const images = item.images || [];
      await api(`/api/admin/products/${item._id}`, { method: "PATCH", body: JSON.stringify({
        ...item, category: item.category?._id || item.category, images, status: next,
      }) });
      notify(`Product moved to ${next}.`, "success"); load();
    } catch (err) { notify(err.message, "error"); }
  }

  const flatCategories = useMemo(() => flattenCategories(categories), [categories]);
  return (
    <>
      <SectionHeading title={title} description={type === "project" ? "Manage the ready-to-build projects shown in the storefront." : "Manage your products, visibility, and inventory."} action={<button className="admin-button admin-button--primary" type="button" onClick={() => setEditor(null)}>＋ Add {type === "project" ? "project" : "product"}</button>} />
      <section className="admin-panel">
        <div className="admin-toolbar"><label className="admin-search"><span>⌕</span><input value={search} onChange={(event) => { setPage(1); setSearch(event.target.value); }} placeholder={`Search ${type === "project" ? "projects" : "products"}…`} /></label><select aria-label="Filter by category" value={category} onChange={(event) => { setPage(1); setCategory(event.target.value); }}><option value="">All categories</option>{flatCategories.map((entry) => <option key={entry._id} value={entry._id}>{`${"— ".repeat(entry.depth)}${entry.name}`}</option>)}</select><select aria-label="Filter by status" value={status} onChange={(event) => { setPage(1); setStatus(event.target.value); }}><option value="">All statuses</option><option value="published">Published</option><option value="draft">Draft</option></select></div>
        {error && <p className="admin-notice admin-notice--error" role="alert">{error}</p>}
        {loading ? <div className="admin-loading"><span className="admin-spinner" /> Loading {title.toLowerCase()}…</div> : <DataTable headers={["Item", "Category", "Price", "Stock", "Status", "Actions"]} rows={items.map((item) => <tr key={item._id}>
          <td data-label="Item"><div className="admin-product-cell">{item.images?.[0] && <img src={item.images[0].startsWith("http") ? item.images[0] : `https://images.unsplash.com/${item.images[0]}?auto=format&fit=crop&w=100&q=80`} alt="" />}<span><strong>{item.name}</strong><small>/{item.slug}</small></span></div></td>
          <td data-label="Category">{item.category?.name || "Unassigned"}</td><td data-label="Price">{money(item.price)}{item.mrp && <small className="admin-subtext">MRP {money(item.mrp)}</small>}</td><td data-label="Stock">{item.stock}</td><td data-label="Status"><StatusPill status={item.status} /></td>
          <td data-label="Actions"><div className="admin-row-actions"><button type="button" onClick={() => setEditor(item)}>Edit</button><button type="button" onClick={() => toggleStatus(item)}>{item.status === "published" ? "Make draft" : "Publish"}</button><button className="is-danger" type="button" onClick={() => remove(item)}>Delete</button></div></td>
        </tr>)} emptyText={`No ${title.toLowerCase()} match those filters.`} />}
        {!loading && pages > 1 && <div className="admin-pagination"><span>Page {page} of {pages}</span><div><button type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</button><button type="button" disabled={page >= pages} onClick={() => setPage((value) => value + 1)}>Next</button></div></div>}
      </section>
      {editor !== undefined && <ProductEditor item={editor} type={type} categories={categories} onClose={() => setEditor(undefined)} onSaved={() => { setEditor(undefined); load(); }} notify={notify} />}
    </>
  );
}

function CategoriesPage({ notify }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editor, setEditor] = useState(undefined);
  async function load() {
    setLoading(true); setError("");
    try { setItems((await api("/api/admin/categories")).items); }
    catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);
  async function remove(item) {
    if (!window.confirm(`Delete category "${item.name}"?`)) return;
    try { await api(`/api/admin/categories/${item._id}`, { method: "DELETE" }); notify("Category deleted.", "success"); load(); }
    catch (err) { notify(err.message, "error"); }
  }
  const flat = flattenCategories(items);
  return (
    <>
      <SectionHeading title="Categories" description="Build the category tree and choose the order used by storefront tiles." action={<button className="admin-button admin-button--primary" type="button" onClick={() => setEditor(null)}>＋ Add category</button>} />
      <section className="admin-panel">
        {error && <p className="admin-notice admin-notice--error" role="alert">{error}</p>}
        {loading ? <div className="admin-loading"><span className="admin-spinner" /> Loading categories…</div> : <DataTable headers={["Category", "Slug", "Parent", "Order", "Visibility", "Actions"]} rows={flat.map((item) => <tr key={item._id}>
          <td data-label="Category"><strong>{`${"— ".repeat(item.depth)}${item.name}`}</strong></td><td data-label="Slug"><code>{item.slug}</code></td><td data-label="Parent">{item.parent?.name || "Top level"}</td><td data-label="Order">{item.order}</td><td data-label="Visibility"><StatusPill status={item.active ? "active" : "inactive"} /></td>
          <td data-label="Actions"><div className="admin-row-actions"><button type="button" onClick={() => setEditor(item)}>Edit</button><button className="is-danger" type="button" onClick={() => remove(item)}>Delete</button></div></td>
        </tr>)} emptyText="Add a category to start building the catalog." />}
      </section>
      {editor !== undefined && <CategoryEditor item={editor} categories={items} onClose={() => setEditor(undefined)} onSaved={() => { setEditor(undefined); load(); }} notify={notify} />}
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
  async function load() {
    setLoading(true); setError("");
    try {
      const query = new URLSearchParams({ ...(status ? { status } : {}), ...(from ? { from } : {}), ...(to ? { to } : {}) });
      setItems((await api(`/api/admin/orders?${query}`)).items);
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, [status, from, to]);

  async function changeStatus(order, nextStatus) {
    if (!window.confirm(`Change order ${order.orderId} to "${nextStatus}"?`)) return;
    try {
      const { item } = await api(`/api/admin/orders/${order._id}`, { method: "PATCH", body: JSON.stringify({ status: nextStatus, note: `Status changed to ${nextStatus}` }) });
      setSelected(item); notify("Order status updated.", "success"); load();
    } catch (err) { notify(err.message, "error"); }
  }
  return (
    <>
      <SectionHeading title="Orders" description="Review order details, delivery addresses, and fulfillment status." />
      <section className="admin-panel">
        <div className="admin-toolbar"><select aria-label="Filter orders by status" value={status} onChange={(event) => setStatus(event.target.value)}><option value="">All statuses</option>{orderStatuses.map((value) => <option key={value}>{value}</option>)}</select><label className="admin-date-filter">From<input type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></label><label className="admin-date-filter">To<input type="date" value={to} onChange={(event) => setTo(event.target.value)} /></label></div>
        {error && <p className="admin-notice admin-notice--error" role="alert">{error}</p>}
        {loading ? <div className="admin-loading"><span className="admin-spinner" /> Loading orders…</div> : <DataTable headers={["Order", "Customer", "Placed", "Total", "Status", "Details"]} rows={items.map((order) => <tr key={order._id}>
          <td data-label="Order"><strong>#{order.orderId}</strong></td><td data-label="Customer"><span>{order.customer?.fullName}</span><small>{order.customer?.email}</small></td><td data-label="Placed">{dateText(order.createdAt)}</td><td data-label="Total">{money(order.total)}</td><td data-label="Status"><StatusPill status={order.status} /></td><td data-label="Details"><button className="admin-inline-button" type="button" onClick={() => setSelected(order)}>View order</button></td>
        </tr>)} emptyText="Orders will appear here after customers check out." />}
      </section>
      {selected && <OrderDetails order={selected} onClose={() => setSelected(null)} onStatusChange={changeStatus} />}
    </>
  );
}

function OrderDetails({ order, onClose, onStatusChange }) {
  const address = order.deliveryAddress || {};
  const mapUrl = Number.isFinite(address.lat) && Number.isFinite(address.lng)
    ? `https://www.openstreetmap.org/?mlat=${address.lat}&mlon=${address.lng}#map=16/${address.lat}/${address.lng}`
    : `https://www.openstreetmap.org/search?query=${encodeURIComponent([address.address, address.city, address.state, address.pincode].filter(Boolean).join(", "))}`;
  const history = order.statusHistory || [];
  return (
    <div className="admin-modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="admin-modal admin-modal--wide" role="dialog" aria-modal="true" aria-labelledby="admin-order-heading">
        <div className="admin-modal__heading"><div><span className="admin-eyebrow">ORDER DETAILS</span><h2 id="admin-order-heading">#{order.orderId}</h2></div><button type="button" className="admin-icon-button" onClick={onClose} aria-label="Close">×</button></div>
        <div className="admin-order-grid">
          <section className="admin-detail-card"><h3>Customer</h3><strong>{order.customer?.fullName}</strong><p>{order.customer?.email}</p><p>{order.customer?.mobile}</p><small>Order date: {dateText(order.createdAt)}</small></section>
          <section className="admin-detail-card"><h3>Delivery address</h3><strong>{address.fullName}</strong><p>{[address.address, address.landmark, address.city, address.state, address.pincode].filter(Boolean).join(", ")}</p><p>{address.mobile}</p><a className="admin-text-link" href={mapUrl} target="_blank" rel="noreferrer">View on map ↗</a></section>
        </div>
        <section className="admin-detail-card admin-order-items"><h3>Items</h3>{order.items?.map((item) => <div className="admin-order-item" key={item.id}><span>{item.name}<small>{item.quantity} × {money(item.price)}</small></span><strong>{money(item.total)}</strong></div>)}<div className="admin-order-total"><span>Total</span><strong>{money(order.total)}</strong></div><p className="admin-payment-note">Payment: {order.payment?.label} · {order.payment?.status}</p></section>
        <section className="admin-detail-card"><div className="admin-panel__heading"><div><h3>Status timeline</h3><p>Current status: <StatusPill status={order.status} /></p></div><label className="admin-field admin-field--compact">Update status<select value={order.status} onChange={(event) => onStatusChange(order, event.target.value)}>{orderStatuses.map((value) => <option key={value}>{value}</option>)}</select></label></div><ol className="admin-timeline">{history.map((event, index) => <li key={`${event.status}-${event.at}-${index}`}><i /><div><strong>{event.status}</strong><small>{dateText(event.at)}{event.note ? ` · ${event.note}` : ""}</small></div></li>)}</ol></section>
        <div className="admin-modal__actions"><button className="admin-button admin-button--secondary" type="button" onClick={onClose}>Close</button></div>
      </section>
    </div>
  );
}

function CustomersPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  useEffect(() => {
    let active = true;
    setLoading(true);
    const timer = setTimeout(() => {
      api(`/api/admin/customers?search=${encodeURIComponent(search)}`)
        .then((result) => { if (active) setItems(result.items); })
        .catch((err) => { if (active) setError(err.message); })
        .finally(() => { if (active) setLoading(false); });
    }, 180);
    return () => { active = false; clearTimeout(timer); };
  }, [search]);
  return (
    <>
      <SectionHeading title="Customers" description="Browse customer accounts and order history counts." />
      <section className="admin-panel">
        <div className="admin-toolbar"><label className="admin-search"><span>⌕</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name, email, or mobile…" /></label></div>
        {error && <p className="admin-notice admin-notice--error" role="alert">{error}</p>}
        {loading ? <div className="admin-loading"><span className="admin-spinner" /> Loading customers…</div> : <DataTable headers={["Customer", "Mobile", "Joined", "Orders"]} rows={items.map((customer) => <tr key={customer._id}><td data-label="Customer"><strong>{customer.fullName}</strong><small>{customer.email}</small></td><td data-label="Mobile">{customer.mobile || "—"}</td><td data-label="Joined">{dateText(customer.createdAt)}</td><td data-label="Orders">{customer.ordersCount}</td></tr>)} emptyText="No customers found." />}
      </section>
    </>
  );
}

export function AdminSection({ section }) {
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
  else if (section === "categories") content = <CategoriesPage notify={notify} />;
  else if (section === "orders") content = <OrdersPage notify={notify} />;
  else if (section === "customers") content = <CustomersPage />;
  else content = <DashboardPage />;
  return <>{content}<Toast toast={toast} dismiss={() => setToast(null)} /></>;
}
