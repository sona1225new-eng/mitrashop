# Plan: Polish, Admin Tables, Editor & Confirm Modal, and Speed (`planpolish.md`)

> **Status:** Awaiting `"approved"` before making any code changes.
> **Execution:** Phase-by-phase (`Phase 1` → `Phase 2` → `Phase 3` → `Phase 4`), stopping after each phase for `"next"`.
> **Data Safety:** Existing MongoDB data (`Product`, `Category`, `Article`, `Order`, `Customer`) will **never** be modified or migrated automatically. Any suggested database indexes in Phase 4 will be presented for your approval first before applying.

---

## PHASE 1 — Remove Compare, Clamp Card Descriptions, Product Read More/Less (`Done`)

### 1. Remove Compare Feature
- **Files:** `src/ShopPages.jsx`, `shop-pages.css` (note: no separate `/compare` route or dedicated compare files exist in the repo; Compare is only inline in `ShopPages.jsx`).
- Remove `compareSelected` state (`ShopPages.jsx` line ~609) and the `⇄ Compare` button (line ~1016).
- Keep Wishlist & Cart buttons intact and balanced in `.shop-product-purchase-row`.

### 2. Short 2-Line Description on Product Cards & List APIs
- **List APIs (`src/lib/storefrontCatalog.js`, `app/api/catalog/route.js`, `app/api/admin/products/route.js`):**
  - Strip HTML tags on list serialization and return a short `shortDescription` (e.g. max ~180 chars plain text) instead of sending full HTML `description` in list payloads.
- **Cards (`src/ListingProductCard.jsx`, `src/LandingPageTwo.jsx`, `shop-pages.css`, `landing-page-two.css`):**
  - Show a clean 2-line CSS-clamped (`-webkit-line-clamp: 2`) plain-text summary where card descriptions appear.

### 3. Product Page Full Description + Read More / Show Less
- **`src/ShopPages.jsx` & `shop-pages.css`:**
  - Keep full sanitized HTML `description` on `/product/[slug]`.
  - When description is long (e.g. > ~320px height or > 450 chars), collapse smoothly with a `"Read more"` / `"Show less"` toggle button.

### 4. Ready-Made Projects Category Check
- Verify `ready-made-projects` (and its subcategories) are excluded from **Products** Add/Edit dropdowns and list filters (already implemented in `AdminWorkspace.jsx` & `validateProductCategories.js`), while keeping the category intact for Ready-made projects and Categories pages.

---

## PHASE 2 — Unified Admin Tables UI (`Done`)
- **Files:** `src/AdminWorkspace.jsx`, `admin.css`
- Apply one shared table & row layout across **Products**, **Ready-made projects**, **Inventory**, **Orders**, **Customers**, **Categories**, and **Blogs & tutorials**:
  - Name/primary column `min-width: 320px`, 2-line clamp (`…`) with `title` tooltip on hover for full name, and 1-line small slug underneath.
  - Consistent `48×48` rounded thumbnail (`border-radius: 10px`, `object-fit: cover`).
  - Minimum `14px` table text with strong contrast; smaller `MRP` below `Price`; clear status badges (`published` green, `draft` grey, `low stock` orange).
  - Single-line Actions: primary **Edit** button + `"⋯"` overflow menu (`Make draft` / `Publish` / `Delete` in red).
  - Sticky table header, subtle row hover, uniform row height, horizontal scroll inside `.admin-table-wrap` on medium screens, and card layout on small mobile screens.

---

## PHASE 3 — HugeRTE Source Code & Languages + Custom Confirm Modal (`Done`)
- **HugeRTE (`src/components/RichTextEditor.jsx`):**
  - Add `"code"` (`<>` Source code) button to the toolbar.
  - Configure `codesample_languages` with: `Arduino / C++` (`cpp`), `Python` (`python`), `JavaScript` (`javascript`), `HTML` (`markup`), `CSS` (`css`), `JSON` (`json`), `Bash` (`bash`).
- **Custom Confirm Modal (`src/AdminWorkspace.jsx`, `src/components/AdminConfirmModal.jsx`, `admin.css`):**
  - Replace all `window.confirm` calls (`ProductsPage`, `ArticlesPage`, `OrdersPage`, `SettingsPage` unsaved tab guard) with a rounded purple-themed Confirm Modal (`Cancel` + purple `Confirm`, or red `Delete` for destructive actions).
  - No confirm on **Edit**; confirm only on **Make draft / Publish / Status change / Delete**.

---

## PHASE 4 — Website Speed & Performance (`Pending`)
- **Before Baseline:** Record current `npm run build` route/bundle metrics before Phase 4 changes.
- **Images (`src/StorefrontData.jsx`, `src/LandingPageTwo.jsx`, `src/ShopPages.jsx`):**
  - Inject Cloudinary `f_auto,q_auto,w_<width>` transforms in `productImageUrl` for Cloudinary URLs.
  - Use `next/image` with `loading="lazy"`, proper `sizes`, and `priority` on the above-the-fold hero/main product image.
- **Caching / ISR & Revalidation:**
  - Add `revalidate = 300` (ISR) on public storefront pages (`/landing-page-two`, `/category/[slug]`, `/product/[slug]`, `/blog`, `/blog/[slug]`) and keep `revalidateStorefront()` on admin mutations.
- **Queries & MongoDB:**
  - Keep `globalThis` connection caching in `src/lib/db.js`; use `.lean()` + `.select(...)` projections on public/admin list queries (skipping full `description`/`content` in list projections).
  - **Index Suggestions (Report Only — No Auto-Apply):** Recommend any beneficial indexes (e.g. `Product: { status: 1, category: 1, createdAt: -1 }`, `Order: { createdAt: -1 }`) and wait for your approval before creating them.
- **Fonts, Scripts & Code Splitting:**
  - Switch Google Fonts `<link>` in `app/layout.jsx` to `next/font/google` (`DM_Sans`, `Manrope`).
  - Keep HugeRTE, `AdminMediaPicker`, `BackupRestorePanel`, `ClearDataPanel` dynamically imported (`admin`-only). Defer reCAPTCHA script loading only to forms that use it (`login`, `signup`, `checkout`, `contact`, `newsletter`, `admin/login`).
- **Deployment Advice (Vercel + MongoDB Atlas):**
  - Set Vercel **Function Region** to the same region as your MongoDB Atlas cluster (e.g., Mumbai `bom1` for Atlas `ap-south-1`) to minimize database round-trip latency.
- **After Metrics:** Compare `npm run build` output and bundle sizes after Phase 4.
