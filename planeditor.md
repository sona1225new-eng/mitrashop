# Plan: HugeRTE Rich-Text Editor Across Admin Dashboard (`planeditor.md`)

> **Status:** Awaiting `"approved"` before installing `hugerte` or editing any code.
> **Scope Lock:** Public site Header, Footer, and existing customer flows remain untouched. HugeRTE is loaded **only** in Admin pages (`dynamic(..., { ssr: false })`) so the public storefront bundle size stays unaffected.

---

## 1. Inventory of Editors & Description Fields Found

### Replaced with HugeRTE (`RichTextEditor`)
1. **Products Description** (`src/AdminWorkspace.jsx` → `ProductEditor`, `type === "product"`, line ~800)
2. **Ready-Made Projects Description** (`src/AdminWorkspace.jsx` → `ProductEditor`, `type === "project"`, line ~800)
3. **Categories Description** (`src/AdminWorkspace.jsx` → `CategoryEditor`, line ~1025)
4. **Blogs & Tutorials Article Editor** (`src/AdminWorkspace.jsx` → `AdminArticleEditor`, line ~1653 — replaces the custom `contentEditable` `RichTextEditor`)

### Kept as Plain Textareas / Inputs (Not Rich-Text)
- **Specifications** (`ProductEditor` `specsInput`, one `Label: Value` per line) — kept as plain `<textarea>` as requested.
- **Kit Option Short Description & Includes** (`ProductEditor`, max 300 chars / line-separated).
- **SEO Meta Description & Excerpt** (`ProductEditor`, `AdminArticleEditor`, `SeoPage`, max 160–600 chars plain text).
- **Notifications Broadcast Message** (`NotificationsPage`) & **Store Address** (`StoreProfilePage`).
- **Email Templates** (`src/lib/emailTemplates.js` — code-defined transactional templates, no admin textarea).

---

## 2. Package & Reusable Component Architecture

- **New Package:** `hugerte` (installed via `npm i hugerte`, bundled locally — no external CDN).
- **New Component — `src/components/RichTextEditor.jsx`:**
  - Loaded in `src/AdminWorkspace.jsx` using `next/dynamic(() => import("./components/RichTextEditor.jsx"), { ssr: false })`.
  - **Props:** `value`, `onChange`, `height` (default `320`), `placeholder`, `autosaveId` (optional localStorage draft key), `mediaFolder` (default `"Other"`).
  - **Config:**
    - `theme: "silver"`, `skin: "oxide"`, `icons: "default"` (loaded from local `hugerte` package / `public/hugerte` static assets if needed for Next.js Turbopack).
    - `content_style`: DM Sans font, `#17112b` text, `#6526c7` links/accents, clean spacing for `h1–h6`, `ul/ol`, `table`, `blockquote`, `pre/code`.
    - **Plugins:** `lists`, `link`, `image`, `table`, `code`, `codesample`, `charmap`, `anchor`, `autolink`, `autoresize`, `autosave`, `fullscreen`, `preview`, `searchreplace`, `visualblocks`, `wordcount`, `media`.
    - **Toolbar:** `undo redo | blocks | bold italic underline | bullist numlist | link image mediaPicker | table codesample blockquote | removeformat fullscreen`.
    - **Autosave:** `autosave_ask_before_unload: true`, `autosave_interval: "20s"`, `autosave_retention: "30m"`, `autosave_prefix` scoped per item (`autosaveId`).
    - **Image Upload & Media Library:**
      - `images_upload_handler` uploads via existing `uploadFilesToMediaLibrary` (`/api/admin/upload-signature` + Cloudinary + saves to `Media` collection, admin-auth protected).
      - Custom `"Choose from Media"` toolbar button opens `MediaPickerModal` so admins can pick existing Media library images directly into the editor.

---

## 3. Sanitization, Security & Data Safety

- **No Schema Changes Required:** `Product.description`, `Category.description`, and `Article.content` are already `String` fields in Mongoose.
- **No Unapproved DB Migrations:** Existing database records are **never** mutated by scripts or background updates. Plain-text descriptions/articles are converted to `<p>...</p>` on-the-fly **only when opened in the editor or rendered on the storefront**, and are only saved as HTML when an admin explicitly clicks Save/Publish.
- **Server-Side Sanitization (`src/lib/articleContent.js` / `src/lib/richHtml.js`):**
  - Uses existing `sanitize-html` on **save** (`POST`/`PATCH` in `/api/admin/products`, `/api/admin/categories`, `/api/admin/articles`) and **render**.
  - Explicitly strips `<script>`, `<iframe>`, `<object>`, `<embed>`, `on*` event attributes, and `javascript:` / `data:` links.
  - Allows safe HugeRTE output: headings, paragraphs, lists, links (`rel="noopener noreferrer"`), images (`http`/`https`), tables, blockquotes, `pre` + `code` (`class="language-*"` for `codesample`), and text alignment styles.
  - **Dry-Run Check Before Removing Existing Content:** Before/during implementation, we will check whether any existing DB records contain tags/attributes that `sanitize-html` would strip and report any differences before saving.

---

## 4. Public Site Rendering & Responsive CSS

- **`src/ShopPages.jsx` & `src/BlogPages.jsx`:**
  - Render sanitized rich HTML for `Product.description`, `Category.description` (where shown), and `Article.content` using `.rich-html-content` / `.journal-article__content`.
- **`shop-pages.css` & `admin.css`:**
  - Public `.rich-html-content`: clean DM Sans typography, `#6526c7` links, responsive images (`max-width: 100%; height: auto;`), horizontal scroll wrapper/table styling on mobile (`overflow-x: auto; display: block;`), styled `blockquote`, and readable `pre`/`code` syntax-highlighted blocks.
  - Admin `admin.css`: rounded HugeRTE outer container matching `--admin-line` and `#6526c7` focus/active toolbar styling, plus mobile-friendly toolbar wrapping.

---

## 5. Files to Add / Modify
- `package.json`: add `hugerte`.
- `src/components/RichTextEditor.jsx` (new): Reusable HugeRTE client component + Media Library picker integration.
- `src/lib/articleContent.js`: Export shared `sanitizeRichHtml` & `plainTextToHtml` helpers (used for products, categories, and articles).
- `app/api/admin/products/route.js`, `app/api/admin/products/[id]/route.js`, `app/api/admin/categories/route.js`, `app/api/admin/categories/[id]/route.js`: Sanitize `description` on save.
- `src/AdminWorkspace.jsx`: Dynamically import `RichTextEditor` (`ssr: false`) and wire into `ProductEditor` (products + projects), `CategoryEditor`, and `AdminArticleEditor`.
- `src/ShopPages.jsx`: Render sanitized `product.description` (and `category.description` if HTML) cleanly.
- `admin.css` & `shop-pages.css`: HugeRTE container styling + public `.rich-html-content` responsive styles.

## 6. Risks & Mitigations
1. **Next.js Turbopack + HugeRTE Static Assets (skins/icons/plugins):** HugeRTE loads `skins/ui/oxide` and `plugins/*` dynamically unless imported or copied to `public/hugerte`. Mitigation: copy/serve `hugerte` static assets locally in `public/hugerte` (or import plugins directly in JS) so zero CDN calls are needed and `npm run build` passes cleanly.
2. **Large Bundle on Public Storefront:** Mitigation: `RichTextEditor` is only imported inside `AdminWorkspace.jsx` via `next/dynamic(..., { ssr: false })`.
3. **XSS via Raw HTML / `codesample`:** Mitigation: Server-side `sanitize-html` strips `<script>`, `<iframe>`, `on*`, and `javascript:` URLs while preserving `language-*` classes on `<code>`.
