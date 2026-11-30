# Mitra Shop

## 0. Recent changes

### Customer account dashboard update

Recent work ne `src/CustomerDashboard.jsx` ko ek compact customer-account experience mein rewrite kiya hai:

- Account dashboard mein ab Overview, My Orders, Addresses and Location aur Profile tabs hain.
- Overview screen total orders, active orders, saved addresses, recent orders aur default-address summary dikhati hai.
- My Orders screen status aur delivery-address filters, order timeline, item breakdown, payment method aur shipping-address details support karti hai.
- Demo statuses ko user-friendly states mein normalize kiya gaya hai: Placed, Packed, Shipped, Out for delivery, Delivered aur Cancelled.
- Addresses and Location section mein address add/edit/delete, default-address selection aur optional latitude/longitude support hai.
- Browser ke geolocation API se current location li ja sakti hai; coordinates ke saath reverse address lookup OpenStreetMap/Nominatim se hoti hai aur location embed OpenStreetMap par render hota hai.
- Profile section naam aur phone update karta hai; email read-only rehta hai aur dedicated password-change form hai.
- Saved account state abhi bhi `src/AuthStore.jsx` ke browser `localStorage` demo stores se aata hai. `mitra-shop-*` keys user, addresses aur orders persist karti hain.
- Address aur order records ke liye phone, pincode aur coordinate validation add kiya gaya hai.
- Older dashboard navigation ke separate wishlist, cart, saved-payment, notifications, support aur security tabs ko is focused account rewrite mein replace kiya gaya hai. Wishlist aur cart ke direct links sidebar mein retain hain.

> Scope note: Yeh change account UI ko storefront ke existing auth/address/order demo model ke saath wire karta hai. Isse backend checkout, order-management API ya real payment/location service add nahi hoti.

## 1. Project overview

Mitra Shop electronics, components, development boards aur maker kits browse karne ke liye storefront hai; audience makers, learners aur electronics hobbyists hain. Is repository ka main app Next.js storefront hai, jabki `dashboard/` ek alag DPS School ERP backend hai—yeh Mitra Shop ke saath wired nahi hai.

Category route mein canonical origin `https://mitrashop-sigma.vercel.app` configured hai. **TODO: confirm ki yeh deployment abhi live hai aur iska domain sahi hai.**

## 2. Tech stack

- Next.js App Router `16.4.6` (lockfile); React aur React DOM `19.3.1` (lockfile).
- Styling plain CSS files se hai; Tailwind dependency/configuration nahi mili.
- Storefront product/category data JavaScript files mein hai. Storefront ke liye database ya e-commerce API routes nahi mile.
- Cart, wishlist, demo login, addresses aur orders browser `localStorage` mein store hote hain.
- External assets: Google Fonts aur Unsplash image URLs.
- `dashboard/` ka separate stack: Express `4.21.2`, Mongoose `8.9.5`, MongoDB; package mein JWT, Cloudinary aur doosri dependencies bhi hain.
- Main app ka Vercel canonical URL code mein hai, deployment settings nahi. **TODO: confirm hosting/project settings.**

## 3. Setup

### Storefront

Node.js version repository mein pin nahi hai (`engines`, `.nvmrc` ya `.node-version` nahi mile). **TODO: confirm supported Node.js version.** npm lockfile root par available hai.

```bash
npm install
npm run dev
npm run build
npm start
```

`npm run dev` development server chalata hai; `npm run build` production build karta hai; `npm start` build serve karta hai. Root storefront ke liye koi required `.env` variable code mein nahi mila.

### Separate `dashboard/` backend

```bash
cd dashboard
npm install
npm run dev
# production-style start
npm start
```

Backend ke liye `dashboard/.env.example` mein yeh variable names hain; yahan koi secret values nahi di gayi:

| Variable | Kaam / current code status |
|---|---|
| `PORT` | Express listener port; code default `5000` use karta hai. |
| `NODE_ENV` | Runtime mode aur test/log behavior. |
| `MONGO_URI` | MongoDB connection; unset ho to code local MongoDB fallback use karta hai. |
| `JWT_SECRET`, `JWT_EXPIRES_IN` | Example file mein token configuration ke liye listed; **TODO: confirm implementation**—current server mein JWT usage nahi mila. |
| `FRONTEND_URL` | Example file mein frontend origin ke liye listed; current CORS origins server mein hard-coded hain. **TODO: confirm intended usage.** |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Example file mein Cloudinary upload config; **TODO: confirm implementation**—current server/model code mein usage nahi mila. |

`dashboard/.env` ko commit/share na karein. `.env.example` mein jo secret-jaisi sample value hai, use production credential na samjhein.

## 4. Folder structure

```text
app/                         Next.js App Router pages aur shared layout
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
dashboard/                   Separate Express/Mongo school ERP backend
  config/                    MongoDB connection
  models/                    Mongoose models
styles.css                   Base/legacy global styles
landing-page-two.css         Homepage/header/footer styling
shop-pages.css               Store, category, product, cart styling
account-pages.css            Account/dashboard styling
```

`pages/`, `app/api/`, `components/`, `lib/utils/`, `next.config.*`, `tailwind.config.*` ya root `.env.example` nahi mile.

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

Separate `dashboard/server.js` Express routes: `GET /` API welcome JSON aur `GET /api/health` health/model status JSON deta hai.

### Category routing aur fill-in

`findCategoryBySlug()` `src/categoriesData.js` mein category, alias, sub-category aur nested sub-category match karta hai. `src/ShopPages.jsx` leaf status decide karta hai:

- Root category ke paas sub-categories hon to `CategoryLanding` tiles dikhata hai.
- Root category ke paas sub-categories na hon, ya matched sub-category ke apne children na hon, to `LeafCategoryListing` aur `ListingProductCard` use hote hain.
- Nested sub-category jiske apne children hon, existing category-listing flow mein rehti hai.

Leaf listing pehle current category ke `productIds` resolve karti hai. Filters inactive hon to same parent ke sibling sub-categories ke products popularity (`reviews`) ke order mein add hote hain; IDs deduplicate hote hain aur extra cards par `Also in {Parent}` tag aata hai. Koi filter active hote hi fill-ins band hote hain. Match/fill na mile to empty state; 12 se zyada results hon to `Load more products` button.

## 6. Data model

Storefront data runtime API se nahi aata; `src/App.jsx` aur `src/categoriesData.js` mein edit hota hai.

- **Product:** current records mein `id`, `name`, `category`, `price`, `rating`, `reviews`, `image`; optional `oldPrice`, `badge`, `isNew`. Product detail component optional `brand`/`manufacturer`, `sku`, `description`, `images`, `stock`/`inStock`, `variants`, `specifications`, `features`, reviews aur attachments jaise fields bhi read kar sakta hai; current sample records mein yeh sab populated nahi hain.
- **Category:** `id`, `name`, `slug`, optional `aliases`, `image`, `description`, `productIds`, `subcategories`.
- **Sub-category:** `name`, `slug`, optional `aliases`/`image`, `productIds`; nested `subcategories` bhi ho sakti hain.
- **Relation:** `productIds` product ke `id` se match karte hain. Product detail URL `/product/{id}` hai.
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
- **`ShopStore` / `AuthStore`:** app-wide React Context stores; cart/wishlist aur demo account data browser storage mein persist karte hain.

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

- **Product add/update:** `src/App.jsx` ke `products` arrays mein unique `id` aur required fields update karein; category page par dikhane ke liye wahi `id` relevant `productIds` mein `src/categoriesData.js` mein add karein.
- **Category/sub-category add:** `categoriesData.js` mein slug, display name, description/image, child list aur product IDs maintain karein. Header category strip isi data ko padhta hai.
- Homepage ke category tiles/legacy header links `LandingPageTwo.jsx` mein separate slug maps use karte hain. Naya slug wahan aur `findCategoryBySlug()` resolver ke against verify karein.
- **Images:** product/category records abhi Unsplash photo IDs expect karte hain; local file path seedha rakhne se image helpers kaam nahi karenge. Local images use karne se pehle helpers update karein. Existing brand assets `public/brands/` ya `public/assets/brands/` mein hain. Exact recommended pixel dimensions: **TODO: confirm**.
- **Naya route:** `app/<route>/page.jsx` add karein, page UI `src/` mein rakhein, zarurat ke mutabik metadata aur responsive CSS add karein. Root layout mein existing providers/styles check karein.

## 10. Deployment

1. Vercel mein repository connect karke Next.js project root repository root rakhein; `dashboard/` ko storefront root na banayein.
2. `npm run build` locally pass karayein, phir Vercel deployment build verify karein.
3. Storefront ke liye current code mein required environment variables nahi mile.
4. Domain badle to `app/category/[slug]/page.jsx` ke canonical `SITE_ORIGIN` ko bhi update karein.

**TODO: confirm** Vercel project/root/build settings aur configured live domain. `dashboard/` ko separately deploy karna padega; uske Mongo/env setup ko storefront deployment se alag rakhein.

## 11. Troubleshooting

- **Broken product/category image:** `image` current helpers ke liye Unsplash photo ID hona chahiye. Network/image failure check karein; local path ke liye helpers adapt karne honge. Brand files ke URL ko `public/` ke relative path se verify karein.
- **Category blank/empty ya fill kam:** product `id` aur category/sub-category `productIds` exact match hone chahiye. Fill-in sirf same-parent sibling mappings se hota hai aur filters active hone par nahi hota.
- **Hydration/storage mismatch:** `ShopStore` aur `AuthStore` browser `localStorage` client mount ke baad read karte hain. Stale demo state ho to relevant `mitra-shop-*` keys clear karke retest karein; storage errors console mein check karein.
- **Build fail:** root par `npm install` aur `npm run build` chalayein. Tailwind setup/config is project mein present nahi hai; Tailwind commands assume na karein.
- **Unknown category slug:** current category resolver miss hone par page first category fallback le sakta hai; slug, alias aur product IDs verify karein. **TODO: confirm intended 404 behavior.**

## 12. Known issues aur TODO

- Repository source mein `TODO`/`FIXME` comments nahi mile.
- Kaafi sub-categories mein empty `productIds` hain; current demo catalog sparse hai. Isliye har leaf ke liye four unique cards ya 12+ pagination data se guarantee nahi hoti.
- Storefront auth, cart, wishlist, addresses aur orders browser-local demo state hain; backend sync nahi. Checkout payment explicitly simulated hai; pincode check sirf 6-digit format validate karta hai, courier lookup nahi.
- Header search currently products section par scroll karta hai; query se product filtering nahi karta. Footer newsletter submit handler bhi data/API submit nahi karta.
- `/account` ka current implementation demo customer data aur browser `localStorage` par based hai; real backend order lifecycle, payment integration aur server-side password/account management nahi hai.
- Address geolocation third-party browser permission aur OpenStreetMap/Nominatim/network availability par depend karti hai. Reverse lookup aur map embed failure par manual address entry available rehti hai.
- `dashboard/` mein sirf Express `/` aur `/api/health` routes mile; is backend ko Mitra Shop e-commerce API na samjhein. JWT/Cloudinary packages aur kuch sample env variables ke active use ko confirm karna baaki hai.
- Main storefront test/lint scripts aur supported Node.js version package metadata mein defined nahi hain.
- Live URL/status, Vercel settings, `#7c4ddb` token, local image dimensions, dashboard env-variable usage aur unknown-category 404 behavior: **TODO: confirm**.

## `TODO: confirm` summary

README mein confirmation pending: supported Node.js version; Vercel hosting/settings aur canonical domain ka live status; `#7c4ddb` design token; local product-image directory/dimensions; dashboard JWT/Cloudinary/`FRONTEND_URL` env usage; aur invalid category slug ke liye 404-vs-fallback behavior.
