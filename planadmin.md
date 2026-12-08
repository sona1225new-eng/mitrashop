# Mitra Shop — Admin, Customer & Landing Page Execution Plan (`planadmin.md`)

> **Status:** Phases 1–8 are implemented and build-verified; waiting for user testing and `"next"`.

---

## 1. Current Project Snapshot (Audit Summary)

- **Stack:** Next.js `16.4.6` (App Router, Turbopack), React `19.0.0`, custom CSS (`landing-page-two.css`, `shop-pages.css`, `account-pages.css`, `admin.css`), MongoDB + Mongoose `9.13.1`, `bcryptjs`, `jose`, `zod`, `cloudinary`, `sanitize-html`.
- **Auth & Middleware:**
  - Admin & API protection lives in `proxy.js` (protects `/admin/:path*` and `/api/admin/:path*`, exempting `/admin/login` and `/api/admin/auth/login`) and `src/lib/adminAuth.js` (`requireAdminApi()`, `getAdminSession()`, `getCustomerSession()`).
  - Admin login rate limiting (5 failed attempts -> 15 min lock) is implemented in `app/api/admin/auth/login/route.js` using `src/models/AdminLoginAttempt.js`.
- **Existing Models (`src/models/`):**
  - `Admin.js`, `AdminLoginAttempt.js`, `Category.js`, `Product.js`, `Order.js`, `Customer.js`, `Article.js`, `StockMovement.js`.
- **Existing Admin UI (`src/AdminWorkspace.jsx` + `app/admin/(panel)/*`):**
  - Sidebar navigation: Overview (`/admin`), Products (`/admin/products`), Inventory (`/admin/inventory`), Ready-made projects (`/admin/projects`), Categories (`/admin/categories`), Blogs & tutorials (`/admin/articles`), Orders (`/admin/orders`), Customers (`/admin/customers`), Analytics (`/admin/analytics`).
  - Topbar: `admin-topbar` (hamburger, breadcrumb/title, Sign out button).
- **Existing Storefront & Customer UI:**
  - Landing page sections order is defined in `src/LandingPageTwo.jsx` (`LandingPageTwo()` at lines 1019–1039).
  - Header bell icon currently sits in `src/LandingPageTwo.jsx` (`Header()`, line 271: `<a className="l2-header-action l2-notification" href="#support" aria-label="Notifications">`).
  - Newsletter form is in `src/LandingPageTwo.jsx` (`Footer()`, line 774).
  - Customer dashboard is in `src/CustomerDashboard.jsx` (tabs: `overview`, `orders`, `addresses`, `profile`) backed by `src/AuthStore.jsx`.
  - Checkout & order creation is in `src/CheckoutPage.jsx` -> `POST /api/orders` (`app/api/orders/route.js`), which already decrements `Product.stock` inside a Mongoose transaction.
  - Seed script: `scripts/seed.mjs`.

---

## 2. Implementation Order (8 Phases)

Work will be executed strictly phase-by-phase. After each phase, execution pauses for testing and your `"next"` confirmation.

1. **Phase 1:** Landing page section order
2. **Phase 2:** Google reCAPTCHA v3
3. **Phase 3:** Notifications (in-app)
4. **Phase 4:** Email management (Resend)
5. **Phase 5:** Low stock alert
6. **Phase 6:** Customers filter
7. **Phase 7:** Products bulk import (CSV)
8. **Phase 8:** SEO

---

## 3. Phase-by-Phase Technical Plan

### Phase 1: Landing Page Section Order
- **Goal:** Move the existing `Ready-made projects` section directly above `Featured products` on `/landing-page-two` without changing either section's design, content, data, or mobile/desktop behavior.
- **Files Modified:**
  - `src/LandingPageTwo.jsx`: Inside `LandingPageTwo()` (where landing page section order is set), move `<ReadyMadeProjects />` to sit immediately before `<FeaturedProducts />`.
  - `landing-page-two.css`: Verify/adjust vertical spacing between `.l2-ready-projects` and `.l2-section--soft` (`#products`) only if needed so spacing stays balanced on desktop and mobile.
- **New Models / Fields / APIs:** None.

---

### Phase 2: Google reCAPTCHA v3
- **Goal:** Protect Signup, Login, Contact/Support, Newsletter, Checkout, and Admin Login with Google reCAPTCHA v3 (threshold `score >= 0.5`; below `0.5` returns `400 "Spam check failed"`). Skip verification in development when keys are absent.
- **New Files:**
  - `src/lib/recaptcha.js`: Server-side `verifyRecaptcha(token, expectedAction)` calling `https://www.google.com/recaptcha/api/siteverify`; skips check in non-production if `RECAPTCHA_SECRET_KEY` is missing.
  - `src/lib/useRecaptcha.js`: Client-side hook/helper that loads `https://www.google.com/recaptcha/api.js?render=<NEXT_PUBLIC_RECAPTCHA_SITE_KEY>` once and exposes `executeRecaptcha(action)` (returns `null` gracefully if `NEXT_PUBLIC_RECAPTCHA_SITE_KEY` is unset).
  - `app/api/newsletter/route.js` & `app/api/contact/route.js`: Backend routes for Newsletter subscription and Contact/Support form submissions (validating with `zod` + `verifyRecaptcha`), storing inquiries/subscriptions cleanly.
- **New Models / Fields:**
  - `src/models/ContactMessage.js`: `{ name, email, mobile, subject, message, status ("new" | "resolved"), createdAt }` (also feeds Phase 3 admin notification on new contact message).
  - `src/models/NewsletterSubscriber.js`: `{ email (unique), createdAt }`.
- **Files Modified:**
  - `src/LoginPage.jsx` & `app/api/customer/auth/route.js` (signup + login)
  - `src/CheckoutPage.jsx` & `app/api/orders/route.js` (checkout)
  - `src/AdminWorkspace.jsx` (`AdminLogin`) & `app/api/admin/auth/login/route.js` (admin login)
  - `src/LandingPageTwo.jsx` (newsletter form in `Footer`, and contact/support form if wired on `#support` or dedicated contact modal/form)
  - `src/lib/adminSchemas.js` (optional `recaptchaToken` field validation)

---

### Phase 3: Notifications (In-App)
- **Goal:** Persistent in-app notifications for both Customers and Admins, 30-second bell auto-refresh, admin toast for new orders, per-event in-app/email toggles, and admin broadcast to customers.
- **New Models / Fields:**
  - `src/models/Notification.js`:
    - `userId` (`ObjectId` ref `Customer`, `null` for admin notifications)
    - `role` (`"customer" | "admin"`)
    - `type` (`"order_placed" | "order_status" | "order_cancelled" | "order_request" | "refund" | "low_stock" | "new_customer" | "contact_message" | "broadcast"`)
    - `title`, `message`, `link`, `isRead` (Boolean, default `false`), `createdAt`
    - Indexes: `{ role: 1, isRead: 1, createdAt: -1 }`, `{ userId: 1, isRead: 1, createdAt: -1 }`.
  - `src/models/NotificationSettings.js` (or `StoreSettings.js` singleton):
    - Event toggle map (`events: { [eventType]: { inApp: Boolean, email: Boolean } }`), plus email settings used in Phase 4.
- **New Files / API Routes:**
  - `src/lib/notifications.js`: Helper `createNotification(...)` and `notifyOrderEvent(...)` respecting event toggles.
  - `app/api/notifications/route.js`: Customer `GET` (own notifications only, `userId === session.sub`, latest + unread count) & `PATCH` (mark one / mark all read).
  - `app/api/admin/notifications/route.js`: Admin `GET` (admin notifications + unread count + latest order timestamp for `"New order received"` toast) & `PATCH` (mark read / mark all read).
  - `app/api/admin/notifications/settings/route.js`: Admin `GET` & `PUT` for event toggles (`inApp` / `email`).
  - `app/api/admin/notifications/broadcast/route.js`: Admin `POST` to broadcast a notification to all customers.
  - `app/admin/(panel)/notifications/page.jsx`: Admin `"Notifications"` section page.
- **Files Modified:**
  - `src/LandingPageTwo.jsx` (`Header` bell icon -> unread badge + dropdown with latest 10, "Mark all read", "View all" -> `/account?tab=notifications`, 30s polling when logged in; preserves existing bell button styling/layout).
  - `src/CustomerDashboard.jsx`: Add `"Notifications"` tab (`?tab=notifications`) showing full notification list and read controls.
  - `src/AdminWorkspace.jsx`: Add `"Notifications"` to `navigation`, add topbar bell with unread badge + dropdown + 30s polling + `"New order received"` toast, and `NotificationsPage` (toggles + broadcast form).
  - `app/api/orders/route.js`, `app/api/orders/[id]/requests/route.js`, `app/api/admin/orders/[id]/route.js`, `app/api/admin/orders/[id]/requests/[requestId]/route.js`, `app/api/customer/auth/route.js`, `app/api/contact/route.js` (emit notifications).
  - `admin.css` & `landing-page-two.css` / `account-pages.css` (dropdown/badge styles matching `#6526c7` theme).

---

### Phase 4: Email Management (Resend)
- **Status: Done** (local build and focused checks pass; live delivery requires configured environment variables).
- **Goal:** Transactional emails via Resend with branded `#6526c7` mobile-friendly templates, non-blocking `sendEmail()` helper, email logs with Resend retry, per-type on/off toggles, and editable `ADMIN_NOTIFY_EMAIL` override.
- **Package:** `resend` is installed.
- **New Models / Fields:**
  - `src/models/EmailLog.js`: `{ to, subject, type, status ("sent" | "failed" | "skipped"), providerId, error, html (safe retry payload), resendable, lastAttemptAt, createdAt }`. Password-reset codes are never retained in the retry payload.
  - `src/models/NotificationSettings.js` (extended): `adminNotifyEmail` (falls back to `process.env.ADMIN_NOTIFY_EMAIL`), `emailEnabledByType` toggles.
- **New Files / API Routes:**
  - `src/lib/email.js`: Common `sendEmail({ to, subject, html, type })` using required `RESEND_API_KEY` and `EMAIL_FROM`; email/provider/logging errors do not fail orders or status updates.
  - `src/lib/emailTemplates.js`: Branded HTML templates (`#6526c7`, responsive) for:
    - Customer: Welcome, Order Placed, Order Status Change, Order Cancelled, Return/Exchange Update, Password Reset.
    - Admin: New Order, Cancel/Return/Exchange Request, Daily Low Stock Summary.
  - `src/lib/notifications.js`: Existing Phase 3 event helpers dispatch both in-app notifications and email; status changes and request updates share the same event helpers.
  - `app/api/admin/emails/route.js`: `GET` email logs (paginated/filtered) + settings (`adminNotifyEmail`, toggles).
  - `app/api/admin/emails/settings/route.js`: `PUT` update `adminNotifyEmail` and per-type email toggles (`zod` validated).
  - `app/api/admin/emails/[id]/resend/route.js`: `POST` resend a failed, safely retryable email log entry through `sendEmail()`.
  - `app/api/admin/emails/low-stock-summary/route.js`: Admin-authenticated `POST` to send a summary manually.
  - `app/api/cron/low-stock-summary/route.js` + `vercel.json`: Daily 03:00 UTC Vercel cron, protected by `CRON_SECRET`.
  - `app/api/customer/password/route.js` (or `app/api/customer/password/reset/route.js`): Trigger password reset email when customer requests reset.
  - `app/admin/(panel)/emails/page.jsx`: Admin `"Emails"` section page.
- **Files Modified:**
  - `src/AdminWorkspace.jsx`: Add `"Emails"` to sidebar `navigation` + `EmailsPage` (log table, `"Resend"` button on Failed, on/off toggles, `ADMIN_NOTIFY_EMAIL` setting form).
  - `app/api/orders/route.js`, `app/api/admin/orders/[id]/route.js`, `app/api/orders/[id]/requests/route.js`, `app/api/admin/orders/[id]/requests/[requestId]/route.js`, `app/api/customer/auth/route.js` (call existing unified notification + email helpers).

**Test kaise karun**
1. Configure Resend and the required environment variables, then deploy/restart the app.
2. Sign up a test customer, place an order, change its status, and submit a return/exchange request; check both inboxes and Admin → Emails.
3. Use Admin → Emails to turn one email type off/on; verify disabled emails are logged as `skipped`.
4. Use **Send low-stock summary** for a manual check; the Vercel cron runs daily at 03:00 UTC (08:30 IST).

---

### Phase 5: Low Stock Alert
- **Status: Done** (threshold/schema tests and production build pass).
- **Goal:** Configurable `lowStockThreshold` per product (default `5`), Overview `"Low stock"` card + list with `"Update stock"` link, Inventory `"Low stock"` and `"Out of stock"` tabs, automatic stock deduction on order placement, and admin notification/email when stock crosses into low range or becomes out of stock.
- **Models / Fields Modified:**
  - `src/models/Product.js`: Add `lowStockThreshold: { type: Number, default: 5, min: 0, max: 10000 }`.
  - `src/lib/adminSchemas.js`: Add `lowStockThreshold` (`z.coerce.number().int().min(0).max(10000).default(5)`) to `productSchema`.
- **Files Modified:**
  - `app/api/admin/dashboard/route.js`: Use per-product threshold expressions for low-stock counts/list; out-of-stock remains separate.
  - `app/api/admin/products/route.js`: Update `stock=low` filter to compare against each product's threshold.
  - `app/api/orders/route.js` + `src/lib/stockAlerts.js`: Capture product stock transitions in the stock transaction and alert only on crossing (plus out-of-stock transition), avoiding repeated notifications.
  - `src/lib/notifications.js` + `src/lib/emailTemplates.js`: Create an admin bell notification and optional branded email for each threshold transition; email type uses the Phase 4 toggle system.
  - `src/lib/lowStockSummary.js`: Restrict the daily summary to published inventory products and include each product threshold.
  - `src/AdminWorkspace.jsx`:
    - `ProductEditor`: Add configurable `lowStockThreshold`.
    - `DashboardPage`: Add threshold-aware `"Low stock"` card/list with `"Update stock"` links.
    - `InventoryPage`: Add `"All"`, `"Low stock"`, and `"Out of stock"` tabs and show per-product status/threshold.
- **Test kaise karun**
1. Admin → Products mein item ka threshold `5` se `2` set karein; Inventory → Low stock mein sirf stock `1–2` wale items dekhein.
2. Stock `3` wale item ka order quantity `1` rakhein; order ke baad stock `2` ho aur admin bell/email alert aaye.
3. Usi item ka ek aur order karein; repeated low-stock alert nahi aana chahiye. Stock ko `1` karke final unit order karein; out-of-stock alert aaye.
4. Overview ke `"Update stock"` link aur Inventory ke tino tabs check karein; manual stock adjustment se stock/movement record verify karein.

---

### Phase 6: Customers Filter
- **Status: Done** (production build passes; customer list, metrics, and order-history pagination are implemented).
- **Goal:** Filter/sort customers by `Newest`, `Most orders`, `Highest spend`; display `Total orders` and `Total spent` columns; show `"Top customer"` badge on top 10 customers by spend/orders; clicking a customer opens their orders.
- **Files Modified:**
  - `app/api/admin/customers/route.js`:
    - Support `sort=newest | most_orders | highest_spend`; aggregate order counts/spend before sorting and pagination so all customers are ranked accurately.
    - Join orders by customer ID or email; compute top 10 customers globally by `lifetimeSpend` (Cancelled orders excluded) and return `isTopCustomer`.
  - `app/api/admin/customers/[id]/route.js`: Return lifetime totals across all orders and paginated order history.
  - `src/models/Order.js`: Add an index on `{ user, createdAt }` for customer-ID order lookups.
  - `src/AdminWorkspace.jsx` (`CustomersPage` & `CustomerDetails`):
    - Add sort filter controls (`Newest`, `Most orders`, `Highest spend`).
    - Rename/display columns `"Total orders"` and `"Total spent"` and render `"Top customer"` badge for `isTopCustomer`.
    - Make customer rows clickable (plus `"View orders"` action) to open paginated order history, with per-order links to the pre-filtered `/admin/orders` view.
- **Test kaise karun**
1. Admin → Customers mein `Newest`, `Most orders`, aur `Highest spend` select karein; pagination par jaa kar bhi ordering verify karein.
2. `Total orders` aur `Total spent` ko customer orders se compare karein; cancelled orders count mein rahenge, lekin spend mein nahi.
3. Top 10 spenders par `"Top customer"` badge dekhein; search lagane par badge global top 10 ke hisaab se hi rahe.
4. Customer row ya `"View orders"` click karein; order history paginate karein aur kisi order ka `"View order"` link khol kar Orders page par matching order verify karein.

---

### Phase 7: Products Bulk Import (CSV)
- **Status: Done** (CSV parser/schema tests and production build pass).
- **Goal:** Admin CSV upload for bulk product creation/updates (`name, slug, category, price, mrp, stock, sku, description, imageUrl`), client/server preview highlighting valid (green) vs invalid (red with reason) rows, duplicate `slug`/`sku` handling (`skip` or `update`), `"Download sample CSV"`, and final import summary (`added`, `updated`, `failed`).
- **Models / Fields Modified:**
  - `src/models/Product.js`: Add optional trimmed `sku` and a partial index that excludes empty values.
  - `src/lib/adminSchemas.js`: Add `sku` to `productSchema` and validated `bulkImportRowSchema`.
- **New Files / API Routes:**
  - `src/lib/csvParser.js`: RFC-4180-compatible CSV parser (quoted commas, escaped quotes, and embedded newlines) + sample CSV generator.
  - `app/api/admin/products/bulk-import/route.js`:
    - Admin-protected `POST` with `mode: "preview" | "commit"` and `duplicateAction: "skip" | "update"`.
    - Validates each row with Zod, resolves categories by slug/name, checks existing slugs/SKUs, previews valid/skipped/invalid rows, and commits per-row inserts/updates with a summary and storefront revalidation.
- **Files Modified:**
  - `src/AdminWorkspace.jsx` (`ProductsPage` + `ProductEditor`): Add CSV import modal, sample download, duplicate action, preview/confirm flow, summary, and editable product SKU.
  - `admin.css`: Style import actions, responsive modal, and green/amber/red preview states.
- **Test kaise karun**
1. Products → **Bulk import CSV** → **Download sample CSV**; replace its category placeholder with an existing category name/slug, then upload and preview.
2. Verify valid rows are green, invalid rows red with a reason; try a quoted comma/newline in a description and a deliberately invalid price/category.
3. Use an existing slug or SKU and test both **Skip existing** and **Update existing product** before confirming.
4. Check the added/updated/skipped/failed summary and the Products list; newly imported products start as drafts.

---

### Phase 8: SEO
- **Status: Done** (SEO/schema tests and production build pass; live database, analytics, and verification ownership need deployment testing).
- **Goal:**
  1. **Article Editor SEO Card:** Collapsible `"SEO"` card in `AdminArticleEditor` with meta title (`60` char counter), meta description (`160` char counter), auto-generated editable slug, focus keyword, share image, live Google search preview, and live SEO score checklist (keyword in title, description 120–160 chars, content 300+ words, image alt text).
  2. **Admin SEO Section (`/admin/seo`):** Sidebar `"SEO"` link, list of site pages (`/`, `/landing-page-two`, `/blog`, `/cart`, `/checkout`, `/login`, `/signup`) with inline meta title/description editor and `"Missing"` tag when blank, plus global SEO settings (`siteTitle`, `defaultDescription`, `defaultShareImage`, `googleAnalyticsId`, `googleSearchConsoleCode`).
  3. **Auto `robots.txt` & `sitemap.xml`:** Dynamic App Router `app/robots.js` and `app/sitemap.js` including static pages, active categories, published products, and published articles.
  4. **Frontend `generateMetadata` & JSON-LD:** Canonical URL, Open Graph, Twitter Card metadata across storefront routes, GA4 / Search Console verification tags in `app/layout.jsx`, and `Product` / `Article` JSON-LD schemas on `/product/[slug]` and `/blog/[slug]`.
- **Note on Landing Page Section Order File:** As noted in Phase 1, the file controlling landing page section order is `src/LandingPageTwo.jsx` (`LandingPageTwo` component).
- **New Models / Fields:**
  - `src/models/Article.js`: Add `metaTitle`, `metaDescription`, `focusKeyword`, `shareImage`, `coverImageAlt`.
  - `src/models/SeoSettings.js`: `{ siteTitle, defaultDescription, defaultShareImage, googleAnalyticsId, googleSearchConsoleCode, pages: [{ path, label, metaTitle, metaDescription }] }`.
- **New Files / API Routes:**
  - `app/admin/(panel)/seo/page.jsx`: Admin `"SEO"` page route.
  - `app/api/admin/seo/route.js`: `GET` & `PUT` global SEO settings + per-page meta tags (`zod` validated + `revalidateStorefront()`).
  - `app/robots.js`: Dynamic `robots.txt` pointing to sitemap and disallowing `/admin` and `/api`.
  - `app/sitemap.js`: Dynamic `sitemap.xml` querying DB for published `Product`, active `Category`, and published `Article` slugs.
  - `src/lib/seo.js`: Helper `getSeoSettings()` (cached) + metadata builder (`buildMetadata`) + JSON-LD helpers.
- **Files Modified:**
  - `src/AdminWorkspace.jsx`: Add `"SEO"` to `navigation`, add collapsible `"SEO"` card + live score/preview in `AdminArticleEditor`, add `SeoPage` in admin.
  - `src/lib/adminSchemas.js`: Add SEO fields to `articleSchema` + `seoSettingsSchema`.
  - `app/layout.jsx`: Add GA4 script & Google Search Console verification meta tag from `getSeoSettings()`, plus default Open Graph / Twitter metadata.

**Test kaise karun**
1. Admin → SEO mein page title/description aur global share settings save karein; blank fields par `"Missing"` tag verify karein, phir storefront page ke source mein canonical, Open Graph, and Twitter metadata check karein.
2. Article editor mein title, slug, meta description, focus keyword, share image, and cover alt text edit karein; preview/score check karke publish karein, then `/blog/<slug>` par Article JSON-LD verify karein.
3. Published product detail par Product JSON-LD check karein; `/robots.txt` aur `/sitemap.xml` mein active categories, published products, aur published articles verify karein (drafts include na hon).
4. Deployment env mein `NEXT_PUBLIC_SITE_URL` set karein, Admin → SEO mein GA4/Google verification values save karein, then deployed page source aur browser network mein tags/script check karein.
  - `app/landing-page-two/page.jsx`, `app/product/[slug]/page.jsx`, `app/category/[slug]/page.jsx`, `app/blog/page.jsx`, `app/blog/[slug]/page.jsx`: Use `generateMetadata()` with `buildMetadata()` (canonical, OG, Twitter) and render JSON-LD `<script type="application/ld+json">` on `product/[slug]` and `blog/[slug]`.

---

## 4. Required npm Packages & Environment Variables

### npm Packages
- **Already installed:** `mongoose`, `bcryptjs`, `jose`, `zod`, `cloudinary`, `sanitize-html`, `next`, `react`, `react-dom`.
- **New package to install:**
  - `resend` (Phase 4 — transactional emails)
  - *(Note: Google reCAPTCHA v3 uses Google's script + `fetch` to `siteverify`, and CSV parsing uses a lightweight zero-dependency parser, keeping bundle size minimal.)*

### Environment Variables (Names Only — Never Commit Values)
- **Existing (`.env.example`):**
  - `MONGODB_URI`
  - `MONGODB_DB`
  - `ADMIN_EMAIL`
  - `ADMIN_PASSWORD`
  - `ADMIN_JWT_SECRET`
  - `CLOUDINARY_CLOUD_NAME`
  - `CLOUDINARY_API_KEY`
  - `CLOUDINARY_API_SECRET`
- **New to add to `.env.example`, `.env.local`, and Vercel:**
  - `NEXT_PUBLIC_RECAPTCHA_SITE_KEY` *(Phase 2)*
  - `RECAPTCHA_SECRET_KEY` *(Phase 2)*
  - `RESEND_API_KEY` *(Phase 4)*
  - `EMAIL_FROM` *(Phase 4)*
  - `ADMIN_NOTIFY_EMAIL` *(Phase 4)*
  - `CRON_SECRET` *(Phase 4 — authorizes the daily Vercel cron endpoint)*
  - `NEXT_PUBLIC_SITE_URL` *(Phase 8 — canonical URLs & sitemap)*

---

## 5. Manual Setup Required From You

1. **`.gitignore` Safeguard:**
   - `.env*` is ignored and `.env.example` is allowed; verify `.env.local` stays untracked before commits.
2. **Google reCAPTCHA v3 (Phase 2):**
   - Open [Google reCAPTCHA Admin Console](https://www.google.com/recaptcha/admin), register a **reCAPTCHA v3** site, add `localhost` and your Vercel domain, and copy `NEXT_PUBLIC_RECAPTCHA_SITE_KEY` & `RECAPTCHA_SECRET_KEY` into `.env.local` and Vercel.
3. **Resend Email Setup (Phase 4):**
   - Create an account on [Resend](https://resend.com), verify your domain (or use Resend's sandbox sender during testing), create an API key, and set `RESEND_API_KEY`, `EMAIL_FROM`, and `ADMIN_NOTIFY_EMAIL` in `.env.local` and Vercel. Set `CRON_SECRET` in Vercel to authorize the scheduled low-stock summary.
4. **Vercel Environment Variables:**
   - Add all new env vars under Vercel Project -> **Settings -> Environment Variables** (Production, Preview, Development) and trigger a redeploy after setting them.
5. **SEO Analytics & Verification (Phase 8):**
   - Provide your Google Analytics 4 Measurement ID (`G-XXXXXXXXXX`) and Google Search Console verification meta tag content in Admin -> SEO -> Global Settings.

---

## 6. Risks & How Existing Functionality Will Be Protected

| Risk | Impact on Existing Features | Mitigation |
| --- | --- | --- |
| **`.env.local` accidentally committed** | Exposed DB/JWT/Resend/Cloudinary secrets | Add `.env*` + `!.env.example` to `.gitignore` in the first code phase and verify with `git status` before every phase summary. |
| **Header / Footer regression** | Breaking mobile/desktop header layout (`l2-header`) or existing bell button | Keep Header & Footer DOM/styles intact; only attach unread badge + dropdown menu to the existing `.l2-notification` button without changing its dimensions or row alignment. |
| **reCAPTCHA breaking local dev or checkout** | Users/tests blocked if keys are missing or Google script fails to load | Skip backend verification in `NODE_ENV !== "production"` when `RECAPTCHA_SECRET_KEY` is unset; fail gracefully on client if `NEXT_PUBLIC_RECAPTCHA_SITE_KEY` is not set. |
| **Email failure aborting orders** | Checkout (`POST /api/orders`) or status updates failing if Resend is down/unconfigured | Run `sendEmail()` inside `try/catch` *after* DB transaction commits; never throw out of `sendEmail()`, log failures to `EmailLog` with `"Resend"` button. |
| **Order & stock transaction conflicts** | Breaking existing `POST /api/orders` stock decrement or `/account` cancel/return/exchange | Keep Mongoose transaction strictly for stock decrement + order creation; emit notifications/emails post-commit. Keep `orderRequests` state machine intact. |
| **Customer privacy leak in notifications** | Customer seeing another customer's order notifications | Always scope `GET /api/notifications` and `PATCH` strictly to `userId: customerSession.sub` and `role: "customer"`. |
| **Unauthenticated Admin APIs** | Unauthorized access to new emails/notifications/SEO/bulk-import routes | Enforce `requireAdminApi()` at the top of every `/api/admin/*` route and verify `proxy.js` matcher covers `/admin/:path*` and `/api/admin/:path*`, plus `zod` validation on all inputs. |
| **Client components vs `generateMetadata`** | Next.js error if `generateMetadata` is exported from `"use client"` files | Keep `generateMetadata` and JSON-LD rendering in Server Component route files (`app/**/page.jsx`), keeping interactive UI in `"use client"` components (`src/*.jsx`). |
