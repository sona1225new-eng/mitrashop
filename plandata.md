# Plan: Backup & Restore (Phase B), Clear Data (Phase A), and Admin User Guide (Phase C)

> **Execution Order:** **Phase B** -> **Phase A** -> **Phase C** (one phase at a time; stop after each phase for `"next"`).
> **Scope Lock:** Storefront UI, Header, Footer, and existing customer/admin features remain untouched. Purple `#6526c7` + DM Sans style preserved.

---

## Shared Foundation (Phase B)
- **New npm Package:** `jszip` (for creating & reading `.zip` backup archives cleanly on server/client).
- **New Model — `src/models/AuditLog.js`:**
  - Fields: `action` (`"backup_create" | "backup_restore_preview" | "backup_restore" | "clear_data" | "demo_migration"`), `actorEmail`, `details` (non-secret summary: collections, counts, mode), `createdAt`.
  - **Security:** Never stores API keys, passwords, password hashes, or tokens.
- **New Helper — `src/lib/adminAudit.js`:**
  - `verifyAdminPassword(password)` (checks logged-in admin via `getAdminSession()` + `bcryptjs.compare` against `Admin.passwordHash`).
  - `logAdminAudit({ action, actorEmail, details })`.
- **New Helper — `src/lib/backupData.js`:**
  - Defines backupable collection groups:
    1. `products` (`Product` where `type: "product"`)
    2. `projects` (`Product` where `type: "project"`)
    3. `categories` (`Category`)
    4. `blogs` (`Article`)
    5. `orders` (`Order`)
    6. `customers` (`Customer` — **strips `passwordHash`, `resetToken`, etc.**)
    7. `settings` (`StoreProfile`, `NotificationSettings` — **excludes `IntegrationSettings` secrets/keys & `Admin` accounts**)
    8. `seo` (`SeoSettings`)
  - `buildBackupZipBuffer({ collections, actorEmail })`: generates `.zip` with `<collection>.json` files + `manifest.json` (`createdAt`, `version`, `counts`, `excludedSecrets: true`).

---

## Phase B: Backup & Restore (Settings -> `"Backup & restore"` tab) — `Done`

### 1. Files to Add / Modify
- `package.json`: install `jszip`.
- `src/models/AuditLog.js` (new)
- `src/lib/adminAudit.js` (new)
- `src/lib/backupData.js` (new)
- `app/api/admin/backup/route.js` (new):
  - `POST`: Admin-only. Accepts `{ collections: [...] }` (or `["everything"]`). Logs audit event and streams `.zip` download.
- `app/api/admin/restore/preview/route.js` (new):
  - `POST`: Admin-only. Accepts `multipart/form-data` `.zip` file, validates `manifest.json` and JSON arrays with safe parsing, returns per-collection counts (`incomingCount`, `existingCount`, `newCount`, `existingMatchCount`) or clear error if corrupt/invalid.
- `app/api/admin/restore/route.js` (new):
  - `POST`: Admin-only. Accepts `.zip` + `mode` (`"merge" | "replace"`) + `collections` + (for `"replace"`) `confirmText === "DELETE"` & `password`.
  - **Safety:** In `"replace"` mode, verifies `"DELETE"` + admin password first, automatically generates a pre-restore safety `.zip` returned or downloadable, replaces only selected collections (never touches `Admin` or `IntegrationSettings` keys), calls `revalidateStorefront()`, and logs audit entry.
- `app/admin/(panel)/settings/[tab]/page.jsx`: add `"backup"` and `"clear-data"` to `settingsTabs`.
- `src/AdminWorkspace.jsx` & `admin.css`:
  - Add `"Backup & restore"` tab under Settings (`settingsTabGroups`).
  - UI: checkboxes for collections + `"Everything"` toggle, `"Create backup"` `.zip` download button; Restore upload dropzone -> Preview table -> `Merge` / `Replace` selector -> `"DELETE"` + password modal for Replace -> auto safety backup download before applying restore -> summary banner.

---

## Phase A: Dummy Data Clear (Settings -> `"Clear data"` tab) — `Done`

### 1. Files to Add / Modify
- `src/models/Product.js`, `src/models/Category.js`, `src/models/Article.js`, `src/models/Order.js`, `src/models/Customer.js`:
  - Add `isDemo: { type: Boolean, default: false }` field.
- `scripts/seed.mjs`:
  - Mark seeded Categories & Products with `isDemo: true`.
- `app/api/admin/clear-data/route.js` (new):
  - `GET`: Admin-only. Returns live counts (`total`, `demoCount`) for `products`, `projects`, `categories`, `blogs`, `orders`, `customers`, `media`, `notifications`, `emailLogs`. Also includes a one-time `"Mark existing seeded/demo records"` migration action (`POST ?action=migrate-demo`) that tags legacy seeded slugs/sample records with `isDemo: true`.
  - `POST`: Admin-only. Requires `confirmText === "DELETE"`, valid `password` (`verifyAdminPassword`), `collections: [...]`, and `scope: "demo" | "all"`.
  - **Safety:** Never deletes `Admin`, `StoreProfile`, `IntegrationSettings`, `SeoSettings`, or `NotificationSettings`. Deletes in batches (`500` docs per batch), triggers `revalidateStorefront()`, logs `AuditLog`, and returns per-collection deleted counts summary.
- `src/AdminWorkspace.jsx` & `admin.css`:
  - Add `"Clear data"` tab under Settings (`settingsTabGroups`).
  - UI: collection cards with total & demo counts, `"Sample/demo data only"` vs `"All records"` toggle, one-click legacy demo migration button, and `"Clear"` action that **automatically downloads a safety `.zip` backup first**, requires typing `"DELETE"` + admin password, and shows batch deletion summary.

---

## Phase C: User Guide (`/admin/help`) — `Done`

### 1. Files to Add / Modify
- `src/lib/adminHelpGuide.js` (new):
  - Hinglish step-by-step documentation for every section: `Overview`, `Products`, `Categories`, `Ready-made projects`, `Media`, `Orders`, `Customers`, `Notifications`, `Emails`, `Settings`, `Backup & restore`, `Clear data`, plus `FAQ & Troubleshooting`, and a 5-step `"Getting started"` checklist.
- `app/admin/(panel)/help/page.jsx` (new):
  - Renders `<AdminSection section="help" />`.
- `src/AdminWorkspace.jsx` & `admin.css`:
  - Add `"Help"` (`/admin/help`) to sidebar `navigation`.
  - Add `HelpPage` with live search box, section jump anchors (supports `/admin/help?topic=...`), Hinglish step-by-step cards, and FAQ accordion.
  - Add a subtle `"?"` help link on every admin section heading pointing to `/admin/help?topic=<section>`.
  - Add the 5-step `"Getting started"` checklist card on Overview (`DashboardPage`).

---

## Risks & Mitigations
1. **Accidental Data Loss during Replace/Clear:** Mitigated by mandatory `"DELETE"` confirmation, admin password re-verification, automatic `.zip` safety backup download before execution, and excluding `Admin` / `IntegrationSettings` keys from clear/replace.
2. **Secret Leakage in Backup/Logs:** Mitigated by explicitly excluding `IntegrationSettings`, `Admin`, `Customer.passwordHash`, and `PasswordResetToken` from backups and never logging passwords or keys in `AuditLog`.
3. **Corrupt or Mismatched Restore ZIP:** Mitigated by strict `manifest.json` + JSON validation in `/api/admin/restore/preview` before any database write.
4. **Large Collection Deletion Timeout:** Mitigated by deleting in `500`-record batches.
