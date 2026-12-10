# Mitra Shop admin and storefront changes

## Workflow

- **Current step:** Phase 6 is complete; wait for the user before any further phase.
- **Initial approval:** Received; Phase 1 was authorized.
- **After approval:** Implement one phase at a time. At each phase boundary, update its status below, report 3–4 test steps, and wait for **next** before continuing.
- **Phase statuses:** Phases 1–6 are **Done**.
- Keep the existing header/footer design, purple `#6526c7`, DM Sans, and rounded-card styling. Do not commit `.env.local` or expose secrets.

## Repository findings

- Admin routes render sections from `src/AdminWorkspace.jsx`; Phase 2 added the Integrations page/section.
- Notification preferences live in `NotificationSettings.events` (a MongoDB `Mixed` object). The original Notifications UI sent the whole `events` object on each toggle, and the settings API replaced that object. There was no shared global notification flag; the whole-object replacement could overwrite sibling preferences when a submitted snapshot was stale or partial. Phase 1 changes this to per-event/channel atomic writes. Email sending also consults the event preference and a separate legacy per-email-type preference (`emailEnabledByType`).
- Products and ready-made projects share the `Product` model and admin editor. Phase 4 now generates unique project slugs, backfills empty project slugs with a dry-run-first script, and redirects former project URLs.
- Product CSV import resolves category IDs first, with slug/name and legacy `category` fallbacks; category and product admin APIs require admin authentication.
- Customer login/signup use a custom `/api/customer/auth` endpoint, `jose` customer JWT, and the `mitra_customer_session` cookie. Customer email is unique; `passwordHash` can be empty. Welcome emails and admin notifications are sent by `notifyWelcomeCustomer`.
- Cart data is stored in browser localStorage for guest and logged-in users. The store already merges duplicate product lines and counts total quantity; header already renders the count. Quantity increases are not capped by stock, and cards do not show per-product cart quantity.
- Product pages use the cached storefront catalog; there is no persisted view counter or view-deduplication endpoint.
- Integration settings now use the `IntegrationSettings` model with environment fallbacks; existing Google Analytics and Search Console values remain in `SeoSettings`. Cloudinary config is enforced for both admin image uploads and customer order-request photo uploads.

## Phases

### Phase 1 — Fix per-event notification toggles

**Status: Done**

**Work**
- Reproduce the issue and trace toggle state from the Notifications UI through settings read/write and each in-app/email sender.
- Keep each event’s `inApp` and `email` preference independent, update only the requested event/channel (or safely merge the complete, validated settings), preserve defaults and any existing email-type overrides, and restore the persisted settings after reload.
- Ensure a disabled event/channel suppresses only that event/channel; unrelated notifications continue to be created/sent.

**Likely files**
- `src/AdminWorkspace.jsx` — Notifications UI state/update flow.
- `app/api/admin/notifications/settings/route.js` — validated, safe settings updates.
- `src/lib/notifications.js` and `src/lib/email.js` — enforcement at creation/send time and preference mapping.
- `src/models/NotificationSettings.js` — settings shape/defaults only if needed.
- `tests/` — focused coverage for independent event/channel behavior, if the existing test setup can exercise it.

**New fields/APIs**
- No new public API expected; likely a safer update contract for the existing authenticated `GET`/`PUT /api/admin/notifications/settings`.
- Avoid adding a shared “all notifications” flag. Any schema change will be documented before implementation if findings require one.

**Risks**
- Existing `Mixed` settings can contain partial or legacy data; defaults and unrelated stored preferences must survive writes.
- In-app and email have different send paths; fixing only the UI can leave emails or notification creation incorrectly enabled.
- Concurrent updates must not overwrite another event/channel with stale client state.

**Manual setup**
- None expected.

**Completed and verified**
- The UI now submits only the selected event, channel, and enabled state. The authenticated `PATCH /api/admin/notifications/settings` writes only that dotted MongoDB field; the existing `PUT` remains supported and updates only the fields supplied instead of replacing the settings object.
- In-app creation and email sending use shared, explicit channel-gating helpers. Focused tests confirm disabling one channel leaves other channels/events enabled and defaults remain enabled.
- `node --test` across `tests/`: 15 passed. `npm run build`: passed.

### Phase 2 — Admin Integrations settings

**Status: Done**

**Work**
- Add an Integrations section with separate cards for reCAPTCHA, Resend, Cloudinary, Google Analytics, Search Console, and Google Sign-In.
- Each card should display enabled/disabled state, masked credentials, a status badge, and an appropriate “Test connection” action.
- Enforce each service’s enabled state in the feature that consumes it. When a database value is absent, use the existing environment-variable configuration as fallback so current deployments continue working.
- Keep secrets out of GET responses and logs; encrypt stored secrets at rest. Preserve or migrate existing GA/Search Console values without silently disabling them.

**Likely files**
- `src/AdminWorkspace.jsx` — navigation and integrations UI.
- New `app/admin/(panel)/integrations/page.jsx`.
- New `app/api/admin/integrations/route.js` plus a test-connection route (or equivalent).
- New `src/models/IntegrationSettings.js` and shared integration/encryption helper under `src/lib/`.
- `src/lib/recaptcha.js`, `src/lib/email.js`, `app/api/admin/upload-signature/route.js`, `app/layout.jsx`, `src/lib/seo.js`, and `src/models/SeoSettings.js` — feature gates, config fallback, and existing GA/Search Console integration.
- `src/lib/adminSchemas.js` and relevant tests.

**New fields/APIs**
- MongoDB integration records/settings: per-provider `enabled`, public/config fields, encrypted secret fields, and test/status metadata as needed. Never return plaintext secrets; return only masked/present indicators.
- Authenticated admin APIs to read/update integration settings and test a provider connection.
- New server-only `INTEGRATION_ENCRYPTION_KEY` environment variable (exact format/length to be established in implementation).

**Risks**
- Encryption key loss makes database-stored secrets unreadable; key rotation/backup needs deliberate handling.
- Resend/Cloudinary/reCAPTCHA have meaningful live connection tests; GA and Search Console may only support configuration/format validation unless appropriate Google APIs and credentials are available.
- Existing env-based deployments must remain functional, and disabling a provider must actually gate its behavior rather than only changing its badge.
- Secrets must never be exposed to client bundles, API responses, logs, or committed files.

**Manual setup**
- Generate a 32-byte base64url `INTEGRATION_ENCRYPTION_KEY` using the command in `README.md`; set the same value in local and Vercel environments before saving database secrets. Keep a secure backup and do not commit `.env.local` or rotate the key without re-encrypting stored values.
- Enter provider credentials in Admin Integrations. Existing `NEXT_PUBLIC_RECAPTCHA_SITE_KEY`, `RECAPTCHA_SECRET_KEY`, `RESEND_API_KEY`, `EMAIL_FROM`, and `CLOUDINARY_*` variables remain fallbacks; optional GA/Search Console/Google OAuth fallbacks are listed in `.env.example` and `README.md`.
- Verify provider domains/keys in each provider console. Search Console’s test checks that a verification value is configured; ownership still needs confirmation in Search Console. Google OAuth’s admin test checks endpoint reachability and Client ID format only; configure Google Cloud and test the full sign-in flow manually.
- Configure Google OAuth redirect URIs as detailed in Phase 3.

**Completed and verified**
- Added the admin Integrations section and masked settings cards for all six requested providers. Admin settings and test APIs require admin authentication; the public settings endpoint exposes only the reCAPTCHA site key and Google Sign-In enabled state.
- Database secrets use AES-256-GCM encryption with `INTEGRATION_ENCRYPTION_KEY`; API responses contain masks only. Missing database values fall back to environment values, and existing GA/Search Console SEO values remain supported.
- Enabled state is enforced for reCAPTCHA verification, Resend email sending, both Cloudinary upload paths, Google Analytics tags, and Search Console metadata. Google Sign-In settings are consumed by the Phase 3 OAuth flow.
- `node --test` across `tests/`: 17 passed. `npm run build`: passed.

### Phase 3 — Customer Google Sign-In

**Status: Done**

**Work**
- Add “Continue with Google” on `/login` and `/signup`, only when Google Sign-In is enabled; match the existing auth-card style and include a Google mark.
- Implement Google authorization-code flow at `/api/customer/auth/google` and `/api/customer/auth/google/callback`, with one-time state/CSRF validation, PKCE, OIDC nonce, secure cookies, token exchange, and verified-email validation.
- Create or link a single customer by verified email; avoid duplicate customer accounts and reject unsafe/unverified identities. Issue the same customer JWT cookie/session used by password login.
- Send the existing welcome email and `new_customer` notification only for a newly created customer; do not require reCAPTCHA on the OAuth button.

**Likely files**
- `src/LoginPage.jsx` and `account-pages.css` — conditional Google buttons.
- New `app/api/customer/auth/google/route.js`, `app/api/customer/auth/google/callback/route.js`, and `src/lib/googleOAuth.js`.
- `src/models/Customer.js`, customer auth/session routes, and `src/CustomerDashboard.jsx` — Google identity/photo and same-session integration.
- Integration settings helper/model from Phase 2 and `tests/googleOAuth.test.js`.

**New fields/APIs**
- Customer `googleId` and `profilePhotoUrl` fields; unique sparse index for Google subject while keeping email uniqueness.
- OAuth start and callback endpoints. Reuse the current `mitra_customer_session` cookie and `createCustomerToken`; do not introduce a second session system.

**Risks**
- Account linking must rely on Google’s verified email claim and handle concurrent first sign-ins without duplicate accounts.
- OAuth state, callback URL validation, and cookie settings are security-critical.
- Disabled Google Sign-In must hide the button and reject OAuth initiation/callback server-side.
- Profile photo URLs are external and can change or become unavailable.

**Manual setup**
- In Google Cloud Console, configure the OAuth consent screen and create an OAuth 2.0 Web application client.
- Add authorized redirect URIs for the production site: `https://<live-domain>/api/customer/auth/google/callback`, and local development: `http://localhost:3000/api/customer/auth/google/callback`. Production origin must match `NEXT_PUBLIC_SITE_URL`.
- Store the Client ID and Client Secret in Admin Integrations (or use the documented server environment fallback); ensure `INTEGRATION_ENCRYPTION_KEY` is configured before saving secrets.
- The Customer schema declares a unique sparse `googleId` index. If production disables Mongoose auto-indexing, create it once before enabling Google Sign-In: `db.customers.createIndex({ googleId: 1 }, { unique: true, sparse: true })`.

**Completed and verified**
- `/login` and `/signup` show a styled Google button only when the public integration settings report Google Sign-In enabled and configured. The button does not invoke reCAPTCHA.
- OAuth uses random state, nonce, and PKCE verifier cookies with `HttpOnly`, `SameSite=Lax`, and production `Secure`; callback verifies state, Google’s RS256 ID token signature, issuer, audience, nonce, and `email_verified`.
- Customer records store Google subject and a validated Google-hosted HTTPS profile photo. Verified email links an existing account; unique indexes and duplicate-key recovery handle concurrent account creation/linking. The existing JWT cookie is issued and matching unclaimed orders are linked. The existing welcome email/admin notification helper runs only for a newly created customer.
- `node --test tests/*.test.js`: 21 passed. `npm run build`: passed.

### Phase 4 — Ready-made project slug generation and migration

**Status: Done**

**Work**
- Ensure project titles generate normalized lowercase, hyphenated slugs, keep the slug editable, and allocate `-2`, `-3`, etc. on collision, including when a title changes.
- Add a one-time backfill script for existing ready-made projects with empty slugs.
- Preserve old URLs when a project slug changes by storing and resolving old-slug redirects; show a clear warning if a safe redirect cannot be created.

**Likely files**
- `src/AdminWorkspace.jsx` — project form auto-generation, manual edits, and collision feedback.
- `app/api/admin/products/route.js`, `app/api/admin/products/[id]/route.js`, and `app/api/admin/products/bulk-import/route.js` — unique allocation, old-slug reservations, and safe writes.
- New `src/models/ProductSlugRedirect.js` and `src/lib/projectSlugAvailability.js` — redirect storage and resolution.
- `app/product/[slug]/page.jsx` — permanent redirect to the current project URL.
- New `scripts/backfill-project-slugs.mjs` — repeatable dry-run/apply migration.
- `scripts/seed.mjs` — do not reinsert seeded projects whose original slug is now an alias.

**New fields/APIs**
- `ProductSlugRedirect` stores unique `oldSlug` and target `productId`; no public write API is added.
- Project saves resolve collisions server-side and return the final slug in the existing authenticated product API response.

**Risks**
- Products and projects share the same unique slug namespace; collision handling must account for both.
- Old URLs must not redirect to the wrong product, loop, or be hijacked by a newly assigned slug.
- Backfill must be repeatable/safe and preserve all existing non-empty slugs.

**Manual setup**
- Back up MongoDB before running the one-time migration against production.
- Run `node --env-file=.env.local scripts/backfill-project-slugs.mjs` first and review the proposed IDs/slugs; apply only with `--apply`.
- If Mongoose auto-indexing is disabled, ensure `productslugredirects.oldSlug` has a unique index before accepting project slug edits (command in `README.md`).

**Completed and verified**
- Project titles auto-generate normalized lowercase slugs; admins can edit the slug. Server-side saves allocate the next free `-2`, `-3`, etc. suffix across current product/project slugs and redirect aliases.
- Changing a project slug stores a permanent old-slug-to-product redirect. The product detail route resolves aliases to the current slug; delete removes redirects. Create, edit, CSV import, and seed paths protect reserved old project URLs.
- Added a dry-run-first script to backfill only ready-made projects with empty slugs; it does not modify existing non-empty slugs. The migration was not run against MongoDB.
- `node --test tests/*.test.js`: 23 passed. `node --check scripts/backfill-project-slugs.mjs`, `npm run build`, and `git diff --check`: passed.

### Phase 5 — Category-ID bulk import and product CSV export

**Status: Done**

**Work**
- Resolve import categories by Mongo `_id`/`categoryId` first, then category slug/name as compatibility fallbacks. Update sample CSV, preview labels, and row errors (including “Category ID not found”).
- Show each category ID in Admin Categories with a Copy ID action.
- Add a Products Export action with “current filters/search” and “All products” choices. Emit the requested columns in order: `name,slug,categoryId,categoryName,price,mrp,stock,sku,status,description,imageUrl,createdAt`.
- Ensure exports can be re-uploaded using the same column names and Update existing behavior. Encode UTF-8 BOM and correctly quote commas, quotes, CR/LF, and Hindi/special characters.

**Likely files**
- `src/lib/csvParser.js`, `src/lib/adminSchemas.js`, and `app/api/admin/products/bulk-import/route.js`.
- `src/AdminWorkspace.jsx` — import preview/sample, category ID display/copy, export controls.
- `app/api/admin/products/route.js` or a new authenticated `app/api/admin/products/export/route.js`.
- `tests/csvParser.test.js` and focused import/export tests.

**New fields/APIs**
- Import input supports `categoryId` and `categoryName` while retaining `category` compatibility.
- New authenticated CSV export endpoint supporting current filters/search versus all products.
- No database schema change expected.

**Risks**
- Category names can be ambiguous; continue to reject ambiguous fallback matches and recommend IDs.
- Export must not accidentally include projects or products outside selected filters unless “All products” is explicitly chosen.
- Existing import behavior creates new entries as drafts; export/import handling of `status` must be explicitly preserved or clearly validated to meet round-trip expectations.
- Import retains its existing 500-row and 2 MB limits; very large exports may need to be split before re-import.

**Manual setup**
- No external setup. Admin must copy the appropriate category ID for hand-created import files.

**Completed and verified**
- Bulk import resolves Mongo category IDs first and supports category slug/name plus legacy `category` fallback. Preview identifies the resolved ID/name; invalid IDs report “Category ID not found.” Categories shows each Mongo ID with a Copy ID button.
- The sample CSV uses a real ID from the admin category list (and is disabled when no category exists). New authenticated export API supports current search/category/status filters or all products and excludes ready-made projects. It emits the required columns, UTF-8 BOM, and safely quoted CSV cells.
- Exported `status` is preserved on create/update when supplied; imports without `status` keep the existing update behavior and create drafts. Blank categories preserve uncategorized products. Shared filters keep product listing and filtered exports aligned.
- `node --test tests/*.test.js`: 28 passed. `npm run build` and `git diff --check`: passed.

**Manual test checklist**
1. In Admin → Categories, copy an ID, download the Products sample CSV, and verify its `categoryId` is a real category ID.
2. In Admin → Products, filter/search and export “Current filters/search”; verify only matching products are present. Export “All products” and confirm ready-made projects are excluded.
3. Open the CSV in Excel and confirm Hindi/special characters display correctly; verify the columns match the required order.
4. Choose “Update existing product,” preview an exported CSV, confirm one row, and verify its status/category remain correct. Try an invalid category ID and confirm the preview reports it.

### Phase 6 — Cart quantity/stock UX and product views

**Status: Done**

**Work**
- Retain one cart line per product and quantity-total header badge; show “In cart: N” on product cards/pages.
- Cap add/set quantity at available stock for both product detail and cart `+`/`-` controls, with the requested “Only N left” feedback. Keep guest and authenticated browser carts working and preserve checkout behavior.
- Track persisted product views, displaying the count near the product title and adding a Views column plus Most viewed sorting to Admin Products.
- Count a visitor at most once per product per day; exclude known bots and authenticated admins.

**Likely files**
- `src/ShopStore.jsx`, `src/ListingProductCard.jsx`, `src/ShopPages.jsx`, `src/StorefrontData.jsx`, and targeted styles in `shop-pages.css`/`landing-page-two.css`.
- `src/models/Product.js`, new view-deduplication model/helper, new public view-count endpoint under `app/api/products/`, and `app/product/[slug]/page.jsx`.
- `app/api/admin/products/route.js` and `src/AdminWorkspace.jsx` for views display and sorting.
- Relevant tests for cart normalization/stock caps and view deduplication.

**New fields/APIs**
- Product `views` counter (default `0`).
- A per-visitor/product/day deduplication record with a unique key and expiry policy.
- Public endpoint to record/read a view for a published product; admin-only product listing sort by views.
- A first-party visitor cookie or session identifier; store only a non-reversible visitor digest where practical.

**Risks**
- Browser cart stock snapshots can become stale; checkout/order APIs remain authoritative and must reject unavailable quantities.
- View deduplication depends on a first-party cookie; clearing/churning cookies can evade daily deduplication. Bot user-agent detection is best-effort and must not expose customer identity.
- MongoDB TTL cleanup is eventual, and unique indexes must be safely created in production.
- Product detail data is cached; displayed view counts may need uncached/dynamic refresh independent of catalog caching.

**Manual setup**
- If MongoDB auto-index creation is disabled, create the unique `productviews` index on `{ productId: 1, visitorHash: 1, day: 1 }` and the TTL index on `{ expiresAt: 1 }`. Exact commands are in `README.md`. The TTL cleanup is eventual; the unique index enforces daily deduplication.
- No new environment variable or third-party service is required.

**Completed and verified**
- Guest and signed-in storefront sessions use the same local cart behavior: duplicate lines merge, quantity is capped at known stock, cart controls reconcile against live catalog stock, and limited additions show “Only N left.” The existing checkout stock validation remains authoritative.
- Product cards and details show cart quantity; the header badge continues to show total units. Ready-made-project cards also show their cart quantity.
- Published product detail visits increment the persisted counter at most once per first-party visitor/product/UTC day. The HttpOnly visitor ID is hashed for deduplication; known bot user agents and authenticated admins are excluded.
- Admin Products shows a Views column and supports Most viewed sorting. Views are not counted for projects or draft products.
- `node --test tests/*.test.js`: 35 passed. `npm run build` and `git diff --check`: passed.

**Manual test checklist**
1. As a guest, add the same in-stock product from a card and detail page. Confirm one cart line, correct `In cart: N`, and total-unit header badge. Repeat while signed in.
2. With a test product stocked at 2, add 2 and try to add/increase beyond that. Confirm the quantity never exceeds stock and the UI reports “Only 0 left” (or the remaining quantity when a bulk add is limited).
3. Open a published product page and note its view count. Refresh/revisit that product on the same UTC day and confirm it increments only once; verify a different visitor/day can count separately. Admin views and known bot user agents should not increment it.
4. In Admin → Products, verify the Views column and Most viewed ordering; confirm projects are not included in that product list.

## Phase checkpoint

Phases 1–6 are Done. Phase 6 has been delivered. Wait for the user before beginning any additional work.
