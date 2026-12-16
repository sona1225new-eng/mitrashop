# Responsive & Cross-Browser Audit Report (`responsive-report.md`)

Audit of Mitra Shop storefront (`styles.css`, `landing-page-two.css`, `shop-pages.css`, `account-pages.css`, `src/CustomerDashboard.jsx`) and Admin Dashboard (`admin.css`) across `320px`, `390px`, `768px`, `1024px`, `1366px`, `1440px`, `1920px`, and `2560px` viewports, plus Windows/macOS/Linux/Android/iOS browser & zoom checks.

> **Scope lock:** Visual design, colours, text, features, Header and Footer look stay unchanged — only responsive layout, fluid sizing, cross-browser CSS, typography scaling, tap targets, and overflow/CLS safety will be fixed after approval.

---

## 1. Viewport-by-Viewport Problems

### 320px & 390px (Small & Standard Mobile)
1. **Header & Utility Bar (`landing-page-two.css`):**
   - `.l2-utility` (`font-size: 8px`) and `.l2-utility__trust > *` (`white-space: nowrap`, lines 41, 796–800) squeeze 3 trust badges across `320px` width.
   - `.l2-search input` drops to `font-size: 9px` (`<= 620px`, line 809) and `.l2-location select` to `12px` (`<= 639px`, line 972), and `.l2-footer__newsletter input` is `14px` (line 719) — **iOS Safari auto-zooms the page on focus whenever any input/select is `< 16px`**.
   - `.l2-search` height (`38px`, line 807), `.l2-header-action` / `.l2-login` / `.l2-more__toggle` (`min-height: 40px`, line 995) are below the **44px** touch target minimum.
2. **Product & Category Grids (`landing-page-two.css`, `shop-pages.css`):**
   - `.l2-product-grid` and `.l2-category-grid` force 2 columns (`repeat(2, 1fr)`, lines 854, 858) down to `320px`, giving each card ~`142px` width — causing cramped titles, `₹` prices, and buttons.
   - `.shop-product-grid` (`repeat(2, minmax(0, 1fr))`, line 304) and `.shop-wishlist-grid` (line 300) also stay 2 columns at `320px` with `font-size: 11px` headings and `9px` `.shop-button--small` buttons (`min-height: 36px`).
   - `.l2-featured-brands__card` uses `width: min(272px, calc(100vw - 56px))` (line 942) and `.l2-featured-brands__actions > button` / `__view-all` are `36px` tall (`< 44px`).
3. **Cart & Product Detail (`shop-pages.css`):**
   - `.shop-cart-item__info h2` (`11px`), `> p` (`9px`), `.shop-inline-action` (`9px`), `.shop-cart-item__price` (`11px`) (lines 296–299, 334) are far below `14px`.
   - `.shop-quantity` (`height: 35px`, `button width: 34px`, lines 47–48) and `.shop-buy-row > .shop-button` (`font-size: 9px`, line 321) are below `44px` tap target and `14px` text.
4. **Account & Login (`account-pages.css`, `src/CustomerDashboard.jsx`):**
   - `.account-timeline li` uses `font-size: 9px` (`<= 560px`, line 1333) and `.account-stat span` uses `11px` (line 1324).
   - Mobile form inputs/selects in `.auth-*`, `.acct-*`, and `.account-*` lack `font-size: 16px` guard on `< 768px` (risk of Safari zoom).
5. **Admin Dashboard (`admin.css`):**
   - `.admin-table td` is `font-size: 10px` with `8px` `::before` labels (`<= 760px`, lines 1597–1607); `.admin-section-heading > .admin-button` is `10px` (line 1636); `.admin-metrics` 2-column cards can clip/squeeze long currency values at `320px`.
   - Admin toolbar buttons, search/filter selects, and table action buttons are `< 44px` height on touch devices.

### 768px (Tablet Portrait)
1. **Admin Sidebar Breakpoint Gap (`admin.css`):**
   - Sidebar drawer collapse is `@media (max-width: 760px)` (line 1490), so at **768px** the `258px` fixed `.admin-sidebar` remains permanently open, leaving only `510px` for `.admin-main` + tables + multi-column grids! Moving the tablet drawer collapse to `max-width: 1023px` (or `900px`) fixes 768px tablet layout.
2. **Storefront Grids & Hero (`landing-page-two.css`, `shop-pages.css`):**
   - `.l2-category-grid` and `.l2-product-grid` drop straight from 4 columns to 2 columns at `<= 900px` (line 768) instead of 3 columns on tablet (`768px–1023px`).
   - `.l2-hero__inner` (`220px minmax(0, 1fr)` at `<= 900px`, line 771) leaves narrow space for `.l2-hero__slide-copy` (`padding: 24px 48px; width: 72%`).
   - `.shop-cart-layout` (`minmax(0, 1fr) 290px`, line 274) and `.shop-category-layout` (`190px minmax(0, 1fr)`, line 282) remain 2-column at `768px`, making cart items and category filter sidebars tight.

### 1024px (Tablet Landscape / Small Laptop)
1. **Header Search Squeeze (`landing-page-two.css`):**
   - `@media (max-width: 900px)` does not apply at `1024px`, so `.l2-header__main` forces brand + search (`min-width: 150px`) + location + bell + wishlist + cart + account + more onto a single row, squeezing `.l2-search` to its minimum width. Same happens on `1366px` laptops at **125% Windows scaling** (~`1093px` CSS px) or **150% browser zoom** (~`910px` CSS px).
2. **4-Column Grids at 1024px:**
   - `.l2-product-grid` / `.l2-category-grid` / `.shop-product-grid--four` use 4 columns inside `976px` container (`~225px` per card); allowing `repeat(3, minmax(0, 1fr))` or `auto-fit` between `768px–1100px` improves card breathing room and zoom resilience (`150%–200%`).

### 1366px & 1440px (Standard Laptop / Desktop)
1. **Header vs Page Container Mismatch (`landing-page-two.css`):**
   - `.l2-header .l2-shell` is `1450px` (line 36) while `.l2-shell` is `1300px` (line 25) and `.admin-content` is `1500px` (`admin.css` line 228). Unifying outer container max-width around `~1400px` (`min(1400px, calc(100% - 48px))`) keeps page edges aligned cleanly.
2. **125% Windows Scaling / 150%–200% Zoom:**
   - Fixed pixel heights/widths on header actions, promo cards, and filter toolbars need `min-width: 0`, `flex-wrap: wrap` at intermediate widths (`<= 1180px`), and fluid `clamp()` font sizes so zooming up to 200% never clips text or causes horizontal scroll.

### 1920px & 2560px (Large & Ultrawide Monitors)
1. **Container Alignment & Large Screen Grid Density:**
   - `.l2-shell`, `.shop-container`, `.auth-shell`, `.acct-shell` (`1300px`) vs `.l2-header .l2-shell` (`1450px`) vs `.admin-content` (`1500px`) have inconsistent max-widths on `1920px` and `2560px` monitors. Standardizing to `~1400px` centered containers (`margin-inline: auto`) keeps all storefronts and admin content balanced on ultrawide screens without excessive empty gutters or over-stretched lines.
   - Product/category grids stay capped at 4 columns instead of scaling smoothly to 4–5 columns where appropriate inside the `1400px` container.

---

## 2. Cross-Browser, Typography, Viewport & Accessibility Issues

1. **Sub-14px Mobile Body Text & Labels (`513` occurrences across CSS files):**
   - Across `landing-page-two.css`, `shop-pages.css`, `account-pages.css`, and `admin.css`, body/card descriptions, links, prices, meta labels, and footer text use `8px–12px` fixed pixel sizes instead of fluid `clamp()` sizing with a `>= 14px` floor for readable mobile body copy.
2. **Touch Targets `< 44px` on Mobile (`<= 767px`):**
   - Buttons, quantity steppers (`34px x 35px`), small action buttons (`36px`), header icon buttons (`40px`), carousel arrows (`36px`), and admin table/toolbar buttons are below `44px`.
3. **`100vh` Instead of `100dvh`:**
   - `shop-pages.css` line 1 (`.shop-page-frame { min-height: 100vh; }`)
   - `admin.css` lines 11, 1422 (`min-height: 100vh`), 1670 (`max-height: calc(100vh - 20px)`), 2946 (`min-height: calc(100vh - 175px)`).
   - On iOS Safari and Android Chrome, `100vh` ignores dynamic browser address bars, causing bottom clipping/jump; should use `100dvh` with `100vh` fallback.
4. **Windows Scrollbar Layout Shift:**
   - `html` in `styles.css` lacks `scrollbar-gutter: stable;`, causing horizontal jump on Windows Chrome/Edge/Firefox when navigating between short and long pages or opening modals.
5. **Safari / Firefox / Chrome Cross-Browser Compatibility:**
   - `.l2-page { overflow-x: hidden; }` (`landing-page-two.css` line 20) can break `position: sticky` in Safari/Chrome — replace with `overflow-x: clip;` (`overflow-x: hidden` fallback only if needed).
   - `backdrop-filter` in `styles.css` (line 31), `landing-page-two.css` (line 424), and `admin.css` (lines 183, 805) lacks `-webkit-backdrop-filter` for Safari.
   - `appearance: none` in `shop-pages.css` (line 167) and `admin.css` (line 3046) lacks `-webkit-appearance: none` and `-moz-appearance: none`.
   - Mobile `<input>`, `<select>`, `<textarea>` elements with `font-size < 16px` trigger iOS Safari zoom-on-focus.
6. **Images & CLS Safety:**
   - Ensure `img { max-width: 100%; height: auto; }` (where aspect ratio isn't fixed by `height: 100%; object-fit: cover;`) and explicit container `aspect-ratio` on card media wrappers so images never overflow containers or shift layout while loading.

---

## 3. Planned Fixes (After `"approved"`)

1. **`styles.css` & `app/layout.jsx`:**
   - Add `scrollbar-gutter: stable` on `html`, `100dvh` support, `overflow-x: clip` safety, `-webkit-backdrop-filter`, and global image/media overflow guards.
2. **`landing-page-two.css`:**
   - Standardize centered container to `min(1400px, calc(100% - ...))` on desktop/ultrawide.
   - Replace `overflow-x: hidden` on `.l2-page` with `overflow-x: clip`.
   - Add intermediate laptop/tablet header wrapping (`<= 1180px`) so `1024px` and `125%` scaling never squeeze search.
   - Scale grids cleanly: mobile `1–2` (`1` col at `<= 360px` where tight, `2` cols `361px–767px`), tablet `2–3` (`768px–1023px`), desktop `4–5` (`>= 1024px` / `>= 1280px`).
   - Add `clamp()` typography (mobile body `>= 14px`), `>= 44px` mobile tap targets, `16px` mobile input/select font-size, and `-webkit-` prefixes.
3. **`shop-pages.css`:**
   - `min-height: 100vh; min-height: 100dvh;`, centered `1400px` container, responsive tablet (`768px`) single-column/drawer transitions for cart & category sidebar, `>= 14px` mobile body text, `>= 44px` tap targets (including quantity buttons & mobile actions), `16px` mobile inputs, `-webkit-appearance: none`.
4. **`account-pages.css` & `src/CustomerDashboard.jsx`:**
   - Centered `1400px` container, `>= 14px` mobile body text, `>= 44px` buttons/tabs, `16px` mobile inputs, and table/timeline overflow safety at `320px–390px`.
5. **`admin.css`:**
   - Collapse sidebar to mobile drawer at `<= 1023px` (fixing `768px` tablet!).
   - Replace `100vh` with `100dvh` (with `100vh` fallback), align `.admin-content` to `min(1400px, 100%)`, add `-webkit-backdrop-filter` & `-webkit-appearance: none`, raise mobile table/button/body font sizes and `44px` tap targets, and ensure `320px` metric/toolbar wrapping without horizontal scroll.
