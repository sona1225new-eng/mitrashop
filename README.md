# Mitra Shop

## 0. Recent changes

### Product categories and specifications

- Admin product and ready-made project forms keep the parent Category separate from the optional Subcategory; changing the parent clears the subcategory.
- Published products and projects require a parent category. Category pages aggregate products assigned to descendants, while subcategory pages contain products assigned directly to that subcategory.
- Product pages show Home → Category → Subcategory → Product breadcrumbs when a subcategory is assigned; the header category menu data is unchanged.
- Product descriptions remain plain text. Optional specifications are stored as trimmed, line-separated plain text and rendered below the description as a label/value table or bullets.
- Product CSV import/export includes `categoryId`, `categoryName`, `subcategoryId`, `subcategoryName`, and `specifications`. Existing category-only CSV files remain supported; a legacy subcategory value resolves to its parent and itself.
- Existing products/projects whose category points to a subcategory can be migrated with `npm run migrate:product-categories -- --apply`. First run without `--apply` to review the dry run.

### Customer account dashboard update

Recent work ne `src/CustomerDashboard.jsx` ko ek compact customer-account experience mein rewrite kiya hai:

- Account dashboard mein ab Overview, My Orders, Addresses and Location aur Profile tabs hain.
- Overview screen total orders, active orders, saved addresses, recent orders aur default-address summary dikhati hai.
- My Orders screen status aur delivery-address filters, order timeline, item breakdown, payment method aur shipping-address details support karti hai.
- Order statuses ko user-friendly states mein normalize kiya gaya hai: Placed, Packed, Shipped, Out for delivery, Delivered aur Cancelled.
- Addresses and Location section mein address add/edit/delete, default-address selection aur optional latitude/longitude support hai.
- Browser ke geolocation API se current location li ja sakti hai; coordinates ke saath reverse address lookup OpenStreetMap/Nominatim se hoti hai aur location embed OpenStreetMap par render hota hai.
- Profile section naam aur phone update karta hai; email read-only rehta hai aur dedicated password-change form hai.
- Customer sessions use the signed server-side session cookie; account profiles, addresses, and orders are loaded from MongoDB for the signed-in customer.
- Address aur order records ke liye phone, pincode aur coordinate validation add kiya gaya hai.
- Older dashboard navigation ke separate wishlist, cart, saved-payment, notifications, support aur security tabs ko is focused account rewrite mein replace kiya gaya hai. Wishlist aur cart ke direct links sidebar mein retain hain.

> Account ka layout existing hai. Customer login, addresses, and orders are backed by MongoDB. Checkout payment processing abhi bhi simulated hai.

### Ready-made project kit options and stock-safe checkout

Latest updates ne ready-made projects ke liye multiple kit variants aur stock-safe ordering add kiye hain:

- Admin → Ready-made projects ab har project ke liye 1–6 kit options manage karta hai: naam, description, price, MRP, stock, SKU, includes, enabled/default/recommended status aur option ordering.
- Product detail page par customer kit option choose karta hai, including option-specific price/MRP/SKU/stock aur included-items list.
- Cart har product aur selected kit option ko separate line ke roop mein store karta hai; same product ke alag kits separate rehte hain aur quantity selected-kit stock se cap hoti hai.
- Cart/checkout MongoDB catalog se latest option stock aur availability reconcile karte hain; unavailable ya out-of-stock kit options checkout se pehle block ho jaate hain.
- Checkout aur order API MongoDB se option price aur stock resolve karte hain, taaki cart ka stale/client price final order amount mein use na ho.
- Confirmed project orders selected kit option ka naam, price, SKU aur includes snapshot store karte hain; order creation atomic stock decrement ke saath hoti hai.
- Kit option ke liye low-stock aur out-of-stock transitions admin notification emails trigger karte hain, aur low-stock summary existing products ke saath kit options ko bhi report karti hai.
- Product/project admin list ab project kit count aur lowest enabled price/default-option stock dikhati hai.
- Existing projects ko one-time Standard kit option mein migrate karne ke liye `npm run migrate:project-kits` script aur `scripts/migrate-project-kit-options.mjs` migration add ki gayi hai.
- Kit option schema, migration fallback aur storefront helpers ke liye focused validation/tests aur standalone `Standard` fallback rakha gaya hai.

## 1. Project overview

Mitra Shop electronics, components, development boards aur maker kits browse karne ke liye storefront hai; audience makers, learners aur electronics hobbyists hain. `app/admin/` isi project ka e-commerce admin panel hai. Purana DPS school dashboard is app ka hissa nahi hai.

Canonical, Open Graph, and Twitter URLs use `NEXT_PUBLIC_SITE_URL`; if it is unset the app falls back to `https://mitrashop-sigma.vercel.app`.

## 2. Tech stack

- Next.js App Router `16.4.6` (lockfile); React aur React DOM `19.3.1` (lockfile).
- Styling plain CSS files se hai; Tailwind dependency/configuration nahi mili.
- Products aur category seed data `src/catalogData.js` aur `src/categoriesData.js` mein hai; runtime catalog MongoDB se `/api/catalog` ke zariye load hota hai.
- Cart aur wishlist browser `localStorage` mein persist hote hain. Customer addresses aur checkout orders MongoDB mein save hote hain; `/account` signed-in customer ke database records load karta hai.
- Admin routes `/admin` par hain; alag admin JWT cookie aur protected `/api/admin/*` routes use karte hain.
- External assets: Google Fonts aur Unsplash image URLs.
- `dashboard/` ka separate stack: Express `4.21.2`, Mongoose `8.9.5`, MongoDB; package mein JWT, Cloudinary aur doosri dependencies bhi hain.
- Main app ka Vercel canonical URL code mein hai, deployment settings nahi. **TODO: confirm hosting/project settings.**

## 3. Setup

### Storefront + admin

Node.js 20.9+ aur npm chahiye. Root npm lockfile available hai.

```bash
npm install
npm run dev
npm run build
npm start
```

`.env.local` banayein (`.env.example` mein sirf variable names hain) aur MongoDB Atlas credentials bharein:

```bash
Copy-Item .env.example .env.local
npm run seed
npm run dev
```

Required values in `.env.local` (never commit that file):

| Variable | Purpose |
|---|---|
| `MONGODB_URI` | MongoDB Atlas connection string. |
| `MONGODB_DB` | Optional database name; defaults to `mitrashop` when blank or unset. |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Initial admin account for `npm run seed`; password must be at least 12 characters. |
| `ADMIN_JWT_SECRET` | At least 32 characters; signs admin/customer session cookies. |
| `INTEGRATION_ENCRYPTION_KEY` | Base64url-encoded 32-byte key used to encrypt integration secrets stored in MongoDB (`INTEGRATIONS_ENCRYPTION_KEY` is also accepted). Keep the same value in local and Vercel environments; back it up securely and do not rotate it without re-encrypting stored secrets. Generate one with `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"`. |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Signed admin image uploads and customer order-request photos (optional until uploads are used). |
| `NEXT_PUBLIC_RECAPTCHA_SITE_KEY`, `RECAPTCHA_SECRET_KEY` | Optional reCAPTCHA fallback credentials. |
| `RESEND_API_KEY`, `EMAIL_FROM` | Optional Resend fallback credentials. |
| `NEXT_PUBLIC_GA_MEASUREMENT_ID`, `GOOGLE_SEARCH_CONSOLE_CODE` | Optional Google Analytics and Search Console fallback values. Existing SEO settings remain supported. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Optional Google Sign-In fallback credentials. |
| `NEXT_PUBLIC_SITE_URL` | Public site origin used for canonical links, social metadata, `robots.txt`, and `sitemap.xml`. |

Admin Integrations can store provider credentials encrypted in MongoDB. When a database value is not set, the app continues to use the corresponding server environment variable (including `NEXT_PUBLIC_RECAPTCHA_SITE_KEY` for the public reCAPTCHA key). Never commit `.env.local` or the generated encryption key.

### Google customer sign-in

1. In Google Cloud Console, configure the OAuth consent screen and create an OAuth 2.0 Client ID of type **Web application**.
2. Add these authorized redirect URIs, replacing the production example with the exact origin in `NEXT_PUBLIC_SITE_URL`:
   - `https://<live-domain>/api/customer/auth/google/callback`
   - `http://localhost:3000/api/customer/auth/google/callback`
3. In Admin → Integrations → Google Sign-In, save the Client ID and Client Secret and enable the provider. The encrypted integration settings require `INTEGRATION_ENCRYPTION_KEY`; `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` remain supported as environment fallbacks.
4. The Customer schema declares a unique sparse index on `googleId`. If production disables Mongoose auto-indexing, create it once before enabling Google Sign-In with `db.customers.createIndex({ googleId: 1 }, { unique: true, sparse: true })`.
5. The callback validates Google’s signed ID token, nonce, and verified email; uses OAuth state plus PKCE; and issues the same `mitra_customer_session` cookie as password sign-in. Existing customers with the same verified email are linked rather than duplicated.

### Ready-made project slugs

Project slugs are generated from the title, can be edited in Admin → Ready-made projects, and receive a `-2`, `-3`, etc. suffix when needed. Changing a project slug stores a permanent redirect from its previous `/product/<slug>` URL. If Mongoose auto-indexing is disabled, create the redirect uniqueness index once with `db.productslugredirects.createIndex({ oldSlug: 1 }, { unique: true })` before accepting slug edits.

The one-time backfill is dry-run by default; review its proposed IDs/slugs, back up MongoDB, and pass `--apply` to update only projects with empty slugs:

```powershell
node --env-file=.env.local scripts/backfill-project-slugs.mjs
node --env-file=.env.local scripts/backfill-project-slugs.mjs --apply
```

### Ready-made project kit options

Each ready-made project supports 1–6 independently priced kit options, including optional MRP/SKU, finite or `Unlimited` stock, includes, default/recommended flags, and an enabled toggle. New project orders store the chosen option name, price, and includes snapshot; the order API always reads prices and stock from MongoDB.

After deploying this feature, back up MongoDB and run this idempotent migration once to give existing projects a `Standard` option populated from their current price, MRP, stock, SKU, and includes:

```powershell
npm run migrate:project-kits
```

The script only updates projects that do not already have kit options. Admin → Ready-made projects then shows the lowest enabled price and option count.

### Product CSV import/export

Admin → Products can export current search/category/subcategory/status filters or all products (ready-made projects are excluded). CSV columns are `name,slug,categoryId,categoryName,subcategoryId,subcategoryName,price,mrp,stock,sku,status,description,specifications,imageUrl,createdAt`; exports include a UTF-8 BOM and quote commas, quotes, and embedded newlines. Bulk import accepts category/subcategory IDs, slugs, or names, and older category-only CSV files remain supported. Blank category cells keep products unassigned; blank image URLs clear product images. Use Update existing to round-trip exported products; an exported `status` is preserved, while older imports without that column create drafts.

### Cart stock and product views

The browser cart keeps one line per product and selected kit option, and caps quantity using the latest catalog stock when the cart is reconciled. Checkout remains authoritative and validates/decrements stock and resolves prices in MongoDB. Product view counts are stored on published products; a first-party HttpOnly visitor cookie is hashed before daily deduplication. Known bot user agents and authenticated admins are excluded, though user-agent filtering is best-effort.

If MongoDB auto-index creation is disabled, create the view deduplication and TTL indexes once before enabling production view counting:

```javascript
db.productviews.createIndex(
  { productId: 1, visitorHash: 1, day: 1 },
  { unique: true }
)
db.productviews.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 })
```

MongoDB TTL deletion is eventual; the unique compound index is what prevents repeat counts for the same visitor, product, and UTC day. The `products` collection also benefits from `{ type: 1, views: -1, updatedAt: -1 }` for Admin → Products “Most viewed” sorting.

Seed script existing product/category records ko slug ke basis par duplicate kiye bina insert karta hai; existing catalog records overwrite nahi hote. It also creates/refreshes the configured admin password hash.

## 4. Folder structure

```text
app/                         Next.js App Router pages aur shared layout
  admin/                     Mitra Shop admin login, dashboard and catalog management
  blog/                      Published journal articles and tutorials
  api/                       Catalog, checkout, customer auth, and protected admin APIs
  account/                   Customer dashboard route
  cart/                      Cart route
  category/[slug]/           Dynamic category route
  checkout/                  Checkout route
  landing-page-two/          Storefront homepage route
  login/ signup/              Login/signup routes
  product/[slug]/            Dynamic product detail aur loading UI
  wishlist/                  Wishlist route
src/                         React pages, stores, catalog data aur UI components
public/                      Static brand logos/assets
src/models/                  MongoDB Article, Category, Product, Order, Customer, and Admin models
src/lib/                     Database, admin auth, validation, and catalog helpers
scripts/seed.mjs             Idempotent catalog/admin seed
scripts/backfill-project-slugs.mjs  Dry-run-first project slug migration
admin.css                    Scoped purple admin panel styles
styles.css                   Base/legacy global styles
landing-page-two.css         Homepage/header/footer styling
shop-pages.css               Store, category, product, cart styling
account-pages.css            Account/dashboard styling
```

The former DPS school dashboard is not restored or used by these routes.

## 5. Pages aur routes

| Route | File / component | Kya dikhata hai |
|---|---|---|
| `/` | `app/page.jsx` | `/landing-page-two` par redirect. |
| `/landing-page-two` | `app/landing-page-two/page.jsx` → `src/LandingPageTwo.jsx` | Store homepage: hero/promos, categories, featured products, services, reviews, brands aur footer. |
| `/category/[slug]` | `app/category/[slug]/page.jsx` → `src/ShopPages.jsx` | Slug resolver ke baad category landing ya product listing. |
| `/product/[slug]` | `app/product/[slug]/page.jsx` → `src/ShopPages.jsx` | Gallery, price/availability, variants, pincode form, product-info tabs aur similar products. `app/product/[slug]/loading.jsx` loading UI deta hai. |
| `/cart`, `/wishlist` | `app/cart/page.jsx`, `app/wishlist/page.jsx` → `src/ShopPages.jsx` | Cart aur saved products. |
| `/checkout` | `app/checkout/page.jsx` → `src/CheckoutPage.jsx` | Address, delivery aur simulated payment/order confirmation flow. |
| `/login`, `/signup` | `app/login/page.jsx`, `app/signup/page.jsx` → `src/LoginPage.jsx` | Login/signup; same component ko alag initial mode milta hai. |
| `/account` | `app/account/page.jsx` → `src/CustomerDashboard.jsx` | Overview, orders, addresses/location aur profile tabs; password update aur saved-address management; unauthenticated user login par redirect hota hai. Sidebar se wishlist aur cart routes milte hain. |
| `/blog` | `app/blog/page.jsx` → `src/BlogPages.jsx` | Published blog posts aur tutorials ki public listing. |
| `/blog/[slug]` | `app/blog/[slug]/page.jsx` → `src/BlogPages.jsx` | Published article detail, plain-text paragraphs ke saath. |
| `/admin` | `app/admin/(panel)/` | Independent e-commerce dashboard, products/projects, categories, blogs/tutorials, orders, and customers. |
| `/admin/login` | `app/admin/login/page.jsx` | Admin-only email/password sign-in with throttling. |

Admin server APIs `/api/admin/*` require the admin JWT cookie; unauthenticated API requests return 401.
`/admin/articles` mein blog ya tutorial draft/publish, edit, filter aur delete kar sakte hain. Article editor paragraph/headings, text styling, lists, alignment, links, tables, horizontal rules, inline/code blocks, image URL insertion, signed Cloudinary image uploads, and article SEO fields support karta hai. Admin → SEO mein page/global metadata, GA4, and Search Console verification manage hote hain. Published article HTML server par sanitize hota hai aur homepage journal/tutorial sections aur public `/blog` pages mein render hota hai; drafts public API se expose nahi hote.

### Category routing aur fill-in

`findCategoryBySlug()` `src/categoriesData.js` mein category, alias, sub-category aur nested sub-category match karta hai. `src/ShopPages.jsx` leaf status decide karta hai:

- Root category ke paas sub-categories hon to `CategoryLanding` tiles dikhata hai.
- Root category ke paas sub-categories na hon, ya matched sub-category ke apne children na hon, to `LeafCategoryListing` aur `ListingProductCard` use hote hain.
- Nested sub-category jiske apne children hon, existing category-listing flow mein rehti hai.

Leaf listing pehle current category ke `productIds` resolve karti hai. Filters inactive hon to same parent ke sibling sub-categories ke products popularity (`reviews`) ke order mein add hote hain; IDs deduplicate hote hain aur extra cards par `Also in {Parent}` tag aata hai. Koi filter active hote hi fill-ins band hote hain. Match/fill na mile to empty state; 12 se zyada results hon to `Load more products` button.

## 6. Data model

Seed catalog `src/catalogData.js` aur `src/categoriesData.js` mein rakha hai. `npm run seed` MongoDB mein categories, products, and projects insert karta hai. Runtime storefront pages homepage/category/product/projects ka catalog MongoDB se `/api/catalog` ke zariye read karte hain.

- **Product:** current records mein `id`, `name`, `category`, `price`, `rating`, `reviews`, `image`; optional `oldPrice`, `badge`, `isNew`. Product detail component optional `brand`/`manufacturer`, `sku`, `description`, `images`, `stock`/`inStock`, `variants`, `specifications`, `features`, reviews aur attachments jaise fields bhi read kar sakta hai; current sample records mein yeh sab populated nahi hain.
- **Category:** `id`, `name`, `slug`, optional `aliases`, `image`, `description`, `productIds`, `subcategories`.
- **Sub-category:** `name`, `slug`, optional `aliases`/`image`, `productIds`; nested `subcategories` bhi ho sakti hain.
- **Relation:** MongoDB product `category` reference use karta hai. Product detail URL `/product/{slug}` hai.
- **Brand:** alag storefront brand model nahi mila. `ShopPages.jsx` ka `brandFor()` kuch IDs/category names se brand infer karta hai; homepage featured-brand rail `LandingPageTwo.jsx` mein alag list hai.

Current product/category images Unsplash photo IDs ke roop mein hain. Brand logos `public/brands/` aur `public/assets/brands/` mein hain. Canonical local product-image folder/dimensions specified nahi hain: **TODO: confirm**.

## 7. Components: shared vs page-specific

- **`Header` / `Footer` — shared:** `src/LandingPageTwo.jsx` mein defined; homepage, login, account, checkout aur `ShopPages` ke cart/category/product/wishlist shells mein reuse hote hain. Header ka category strip bhi isi component ka hissa hai. Inhe edit karne se multiple routes badlenge.
- **Homepage `ProductCard` — `src/LandingPageTwo.jsx`:** featured homepage grid ke liye; sirf homepage-card behavior badalna ho to yahin edit karein.
- **Shop `ProductCard` — `src/ShopPages.jsx`:** legacy category listing aur cart ke saved-products area mein. Isse change karne se dono jagah impact ho sakta hai.
- **`CompactProductCard` — `src/ShopPages.jsx`:** product page ke “You might also like” section mein; recommendations badalne par ise target karein, leaf listing card nahi.
- **`LeafCategoryListing` — `src/LeafCategoryListing.jsx`:** slug-derived leaf listing, sibling fill, toolbar, filters, drawer aur empty state; leaf-page layout ke liye specific.
- **`ListingProductCard` — `src/ListingProductCard.jsx`:** sirf leaf listing cards; product detail ke recommendation card se alag.
- **`CategoryLanding` — `src/CategoryLanding.jsx`:** category tiles wali landing view.
- **Filters:** leaf filters `LeafCategoryListing.jsx` mein hain; existing non-leaf flow ke filters `ShopPages.jsx` mein. Dono ke kuch CSS classes shared hain.
- **`ShopStore` / `AuthStore`:** app-wide React Context stores; cart/wishlist browser storage mein persist hote hain, customer session/profile/addresses server-backed hain.

- **`CustomerDashboard`:** account route ke focused tabs aur inline account styles `src/CustomerDashboard.jsx` mein hain: Overview, orders, addresses/location aur profile. Address/location UI browser geolocation aur OpenStreetMap/Nominatim external services use karti hai.

Leaf-only visual changes ke liye `LeafCategoryListing.jsx`, `ListingProductCard.jsx` aur unke scoped rules in `shop-pages.css` se start karein. `Header`, category strip, `Footer`, global CSS aur shared `ShopPages.jsx` cards ko edit karne se doosre pages bhi badal sakte hain.

## 8. Design system

- Shop CSS variables: primary `#39009a`, deep `#260066`, accent `#6b35c8`, background `#f8f6ff`. Leaf listing ke kuch elements `#2a0a5e` use karte hain.
- `#7c4ddb` current stylesheets mein nahi mila: **TODO: confirm** agar yeh intended design token hai.
- Fonts `DM Sans` aur `Manrope` Google Fonts se `app/layout.jsx` mein load hote hain. External fonts unavailable hon to fallback behavior verify karein.
- CSS-based spacing/layout; Tailwind utility/config system nahi hai. Shop container generally `1300px` tak, leaf listing `1366px` tak hai; cards/buttons par 8–12px radius common hai.
- Breakpoints alag stylesheets mein vary karte hain; common values `640/700/768/900/1024/1280px` hain. Ek shared breakpoint token system nahi mila.
- `Header`/`Footer` har main flow mein shared hain; inmein changes se homepage, account, checkout aur shop pages sab impact ho sakte hain.

## 9. Kaam kaise maintain karein

- **Product add/update:** `/admin/products` mein item save karein. `type=project` items `/admin/projects` aur storefront ready-made projects section mein manage hote hain.
- **Category/sub-category add:** `/admin/categories` mein parent, image, order aur visibility set karein; active categories storefront nav/tiles mein aati hain.
- **Images:** product/category records abhi Unsplash photo IDs expect karte hain; local file path seedha rakhne se image helpers kaam nahi karenge. Local images use karne se pehle helpers update karein. Existing brand assets `public/brands/` ya `public/assets/brands/` mein hain. Exact recommended pixel dimensions: **TODO: confirm**.
- **Naya route:** `app/<route>/page.jsx` add karein, page UI `src/` mein rakhein, zarurat ke mutabik metadata aur responsive CSS add karein. Root layout mein existing providers/styles check karein.

## 10. Deployment

1. Vercel mein repository connect karke Next.js project root repository root rakhein; `dashboard/` ko storefront root na banayein.
2. `npm run build` locally pass karayein, phir Vercel deployment build verify karein.
3. Configure `MONGODB_URI`, optional `MONGODB_DB` (defaults to `mitrashop`), `ADMIN_JWT_SECRET`, and `ADMIN_EMAIL`/`ADMIN_PASSWORD`; Cloudinary variables image upload ke liye hain.
4. Configure `NEXT_PUBLIC_SITE_URL` to the canonical public origin before deployment.

**TODO: confirm** Vercel project/root/build settings aur configured live domain. `dashboard/` ko separately deploy karna padega; uske Mongo/env setup ko storefront deployment se alag rakhein.

## 11. Troubleshooting

- **Catalog unavailable:** `.env.local` mein `MONGODB_URI` aur optional `MONGODB_DB` verify karke `npm run seed` chalayein. Database unavailable ho to storefront existing static catalog use karta hai; dev mode mein warning dikhti hai.
- **Broken product/category image:** image Unsplash asset ID ya full URL ho sakti hai. Admin uploads signed Cloudinary URL use karte hain.
- **Category blank/empty ya fill kam:** product `id` aur category/sub-category `productIds` exact match hone chahiye. Fill-in sirf same-parent sibling mappings se hota hai aur filters active hone par nahi hota.
- **Hydration/storage mismatch:** `ShopStore` browser `localStorage` client mount ke baad read karta hai; customer session and account data load from server APIs. Storage/network errors console mein check karein.
- **Build fail:** root par `npm install` aur `npm run build` chalayein. Tailwind setup/config is project mein present nahi hai; Tailwind commands assume na karein.
- **Unknown category slug:** current category resolver miss hone par page first category fallback le sakta hai; slug, alias aur product IDs verify karein. **TODO: confirm intended 404 behavior.**

## 12. Known issues aur TODO

- Repository source mein `TODO`/`FIXME` comments nahi mile.
- Kaafi sub-categories mein empty `productIds` hain; current demo catalog sparse hai. Isliye har leaf ke liye four unique cards ya 12+ pagination data se guarantee nahi hoti.
- Cart aur wishlist local storage mein rehte hain. Customer profile, addresses, and orders are stored in MongoDB and scoped to the signed-in customer. Checkout payment simulated hai, payment gateway nahi hai.
- Header search currently products section par scroll karta hai; query se product filtering nahi karta. Footer newsletter submit handler bhi data/API submit nahi karta.
- `/account` database-backed customer profile, orders, and addresses dikhata hai. Password reset and payment-gateway integrations are not available.
- Address geolocation third-party browser permission aur OpenStreetMap/Nominatim/network availability par depend karti hai. Reverse lookup aur map embed failure par manual address entry available rehti hai.
- Main storefront test/lint scripts aur supported Node.js version package metadata mein defined nahi hain.
- Live URL/status, Vercel settings, `#7c4ddb` token, local image dimensions, dashboard env-variable usage aur unknown-category 404 behavior: **TODO: confirm**.

## `TODO: confirm` summary

README mein confirmation pending: supported Node.js version; Vercel hosting/settings aur canonical domain ka live status; `#7c4ddb` design token; local product-image directory/dimensions; dashboard JWT/Cloudinary/`FRONTEND_URL` env usage; aur invalid category slug ke liye 404-vs-fallback behavior.
