# Plan: Optional Product/Content Fields (Phase A) & Admin Media Library (Phase B)

---

## Phase A: Optional Fields & Draft/Publish Validation — `Done`

### 1. Files to Modify
- **`src/models/Product.js`**
  - Make `price` optional (`default: null`, remove `required: true`) so drafts can be saved with only `name`.
  - Add optional fields if missing: `specifications` (`[{ label, value }]` or string), `weight` (`String`, `default: ""`), `tags` (`[String]`, `default: []`), `metaTitle`, `metaDescription`, `focusKeyword`, `shareImage`.
- **`src/models/Article.js`**
  - Make `content` optional (`default: ""`, remove `required: true`) so blog/tutorial drafts can be saved with only `title`.
- **`src/models/Category.js`**
  - Add optional `status` (`"draft" | "published"`, `default: "published"`) alongside `active` so existing categories stay published and new drafts can be saved with only `name`.
- **`src/lib/adminSchemas.js`**
  - Update `productSchema`, `categorySchema`, and `articleSchema` with status-aware `superRefine`:
    - **When `status === "draft"`:** Only `name` (or `title` for articles) is required; `slug` auto-generates from `name`/`title` if empty; `price`, `category`, `stock`, `mrp`, `sku`, `description`, `images`, `specifications`, `brand`, `weight`, `tags`, SEO fields, `kitOptions` (for projects), `content` (for articles) are all optional.
    - **When `status === "published"`:**
      - Products: `name`, `price`, `category`, `stock` required with clear field-level messages (e.g., `"Price is required to publish."`). Ready-made projects also require at least 1 enabled default kit option.
      - Categories: `name` required (slug auto-generated if empty).
      - Articles: `title` and non-empty `content` required.
- **`app/api/admin/products/route.js` & `app/api/admin/products/[id]/route.js`**
  - Auto-generate `slug` from `name` if omitted/empty on draft/create; only validate `Category.exists(...)` when `category` is non-empty; handle `price: null` cleanly in `syncLegacyProjectFields` / product serialization.
- **`app/api/admin/categories/route.js` & `app/api/admin/categories/[id]/route.js`**
  - Auto-generate `slug` from `name` if empty.
- **`app/api/admin/articles/route.js` & `app/api/admin/articles/[id]/route.js`**
  - Only enforce non-empty `content` when `status === "published"`.
- **`src/AdminWorkspace.jsx` & `admin.css`**
  - In `ProductForm` (Products & Ready-made projects), `CategoryForm`, and `AdminArticleEditor`:
    - Add `"Save draft"` and `"Publish"` actions (or status-aware validation).
    - Mark required publish fields with `*` and optional fields with a subtle `(optional)` label.
    - On publish validation failure, highlight the missing field and scroll it into view with a clear message (`"Price is required to publish"`, etc.).
    - Add optional `specifications`, `weight`, `tags`, and SEO inputs in `ProductForm` (collapsible/clean).
- **`src/ShopPages.jsx`, `src/StorefrontData.jsx`, `src/LandingPageTwo.jsx`, `src/ListingProductCard.jsx`**
  - Hide empty sections (description, specifications, brand, weight, tags, etc.) completely on the customer product page — never render empty boxes, `"undefined"`, or `"null"`.
  - Render a clean placeholder SVG/image whenever a product has no images (`images.length === 0`) or an image fails to load (`onError` fallback).

---

## Phase B: Admin Media Library — `Done`

### 1. New Model & Files
- **`src/models/Media.js` (New):**
  - Fields: `url` (required), `publicId` (Cloudinary public_id, indexed/sparse unique), `name`, `alt`, `tags` (`[String]`), `folder` (`"Products" | "Categories" | "Blogs" | "Projects" | "Banners" | "Other"`, default `"Other"`), `size` (bytes), `width`, `height`, `format`, `uploadedBy` (admin email/id), `createdAt`, `updatedAt`.
- **`src/lib/mediaUsage.js` (New):**
  - Helper to compute `"Where used"` across `Product` (`images`, `shareImage`), `Category` (`image`), and `Article` (`coverImage`, `shareImage`, inline `<img>` in `content`), returning clickable admin edit links (`/admin/products`, `/admin/projects`, `/admin/categories`, `/admin/articles/[id]/edit`).
- **`app/api/admin/media/route.js` (New):**
  - `GET`: Paginated list (`page`, `limit`, `search` across `name`/`tags`/`alt`, `folder`, `date` filter), newest first.
  - `POST`: Save uploaded Cloudinary asset metadata into `Media` collection (admin auth required).
- **`app/api/admin/media/[id]/route.js` (New):**
  - `GET`: Single media item + `whereUsed` list.
  - `PATCH`: Edit `name`, `alt`, `tags`, `folder`.
  - `DELETE`: Check `whereUsed`; unless `?force=true` when `whereUsed.length > 0`, return `{ requiresConfirm: true, usageCount, whereUsed }`. On confirmed delete, delete from Cloudinary (`cloudinary.uploader.destroy(publicId)`) using keys from `getIntegrationProvider("cloudinary")` and remove from `Media` (and optionally clean/leave dependent URLs safe with placeholder fallback).
- **`app/api/admin/media/sync/route.js` (New):**
  - `POST`: Uses `cloudinary.api.resources({ type: "upload", max_results: 100 })` with credentials from `getIntegrationProvider("cloudinary")` to import existing Cloudinary images into `Media` without duplicates (deduped by `publicId` / `url`).
- **`app/admin/(panel)/media/page.jsx` (New):**
  - Renders `<AdminSection section="media" />`.
- **`src/components/AdminMediaPicker.jsx` (New):**
  - Reusable `"Upload new"` (uploads to Cloudinary + auto-saves to `Media` with progress bar, validates `jpg/png/webp/gif` and `<= 5 MB`) and `"Choose from Media"` modal (searchable, filterable, single or multi-select).
  - Product multi-image drag-and-drop reorder list (first image = main image).
- **`src/AdminWorkspace.jsx` & `admin.css`:**
  - Add `"Media"` (`/admin/media`) to sidebar `navigation` right next to `"Blogs & tutorials"`.
  - Build `MediaPage`: drag-and-drop + `"Choose files"` multi-upload with progress bar, 2-column mobile / responsive desktop grid, search + type/date filters, `"Sync from Cloudinary"` button, and click-to-open side panel (large preview, edit name/alt/tags/folder, Copy link, Where used clickable links, Delete with usage-warning confirmation modal).
  - Wire `AdminMediaPicker` into Product images, Ready-made project images, Category image, Article cover image, and Article rich-text inline image button.

---

## Risks & Mitigations
1. **Existing Products / Storefront Data:** Older products may have `price: 0` or missing `specifications`/`tags`. Mitigation: Use safe defaults (`default: null` / `default: []`) and hide empty sections on storefront without breaking existing cart/checkout/order logic.
2. **Deleted Media Referenced by Products/Categories/Articles:** Deleting an image in Media could leave a broken `<img>` URL on storefront. Mitigation: Show a confirmation warning with exact usage count before delete, and add `onError` + empty-image placeholder fallback on storefront cards/galleries.
3. **Cloudinary Disabled or Unconfigured:** If Cloudinary integration is off in **Admin → Settings → Integrations**, uploads and sync must fail gracefully with a clear message and never crash or expose keys.
4. **Admin Auth & Secrets:** Every `/api/admin/media*` route calls `await requireAdminApi()` (in addition to `proxy.js`), and Cloudinary keys are read server-side from `getIntegrationProvider("cloudinary")` only.

## Manual Steps Required From You
- None in code/env if Cloudinary is already enabled in **Admin → Settings → Integrations** (`cloudName`, `apiKey`, `apiSecret`). If it is disabled or empty, turn it on and save your Cloudinary credentials there before testing uploads or `"Sync from Cloudinary"`.
