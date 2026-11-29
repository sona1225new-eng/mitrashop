"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { Footer, Header } from "./LandingPageTwo.jsx";
import { products } from "./App.jsx";
import { useShopStore } from "./ShopStore.jsx";
import { pdfCategories, findCategoryBySlug } from "./categoriesData.js";

// Deduplicate products across all App categories
const rawProducts = Object.values(products).flat();
const allProductsMap = new Map();
rawProducts.forEach((p) => {
  if (p && p.id && !allProductsMap.has(p.id)) {
    allProductsMap.set(p.id, p);
  }
});
const allProducts = Array.from(allProductsMap.values());

const imageUrl = (image, width = 900) => `https://images.unsplash.com/${image}?auto=format&fit=crop&w=${width}&q=85`;
const money = (amount) => `₹${amount.toLocaleString("en-IN")}`;

function getCategoryForProduct(product) {
  if (!product) return { name: "All Products", slug: "development-boards" };
  const found = pdfCategories.find((c) => c.productIds && c.productIds.includes(product.id));
  if (found) return { name: found.name, slug: found.slug };
  return { name: "Development Boards", slug: "development-boards" };
}

function brandFor(product) {
  if (product.id.includes("arduino")) return "Arduino";
  if (product.id.includes("raspberry")) return "Raspberry Pi";
  if (product.id.includes("esp32")) return "Espressif";
  if (product.category === "Tools & lab") return "Mitra Essentials";
  if (product.category === "Maker kits") return "Mitra Maker";
  return "Mitra Tech";
}

function PageFrame({ children, categoryPage = false }) {
  return <div className="shop-page-frame"><Header /><main className={`shop-main${categoryPage ? " shop-main--category" : ""}`}>{children}</main><Footer /></div>;
}

function Breadcrumbs({ items }) {
  return <nav className="shop-breadcrumbs" aria-label="Breadcrumb"><a href="/landing-page-two">Home</a>{items.map((item, index) => <span key={`${item.label}-${index}`}><i>/</i>{item.href ? <a href={item.href}>{item.label}</a> : <strong>{item.label}</strong>}</span>)}</nav>;
}

function EmptyState({ icon, title, text, action, href }) {
  return <section className="shop-empty"><span className="shop-empty__icon">{icon}</span><h2>{title}</h2><p>{text}</p><a className="shop-button shop-button--primary" href={href}>{action}</a></section>;
}

function CompactProductCard({ product }) {
  const { toggleWishlist, wishlist } = useShopStore();
  const saved = wishlist.some((item) => item.id === product.id);

  return (
    <article className="shop-recommendation-card">
      <div className="shop-recommendation-card__media">
        <a href={`/product/${product.id}`} aria-label={`View ${product.name}`}>
          {product.image
            ? <Image src={imageUrl(product.image, 480)} alt={product.name} fill sizes="(min-width: 1280px) 16vw, (min-width: 768px) 25vw, 50vw" unoptimized loading="lazy" />
            : <span className="shop-recommendation-card__placeholder" role="img" aria-label={`${product.name} image unavailable`}>Image unavailable</span>}
        </a>
        {product.sponsored && <span className="shop-recommendation-card__sponsored">Sponsored</span>}
        <button className={`shop-recommendation-card__heart${saved ? " is-saved" : ""}`} type="button" aria-label={`${saved ? "Remove" : "Add"} ${product.name} ${saved ? "from" : "to"} wishlist`} aria-pressed={saved} onClick={() => toggleWishlist(product)}>{saved ? "♥" : "♡"}</button>
      </div>
      <div className="shop-recommendation-card__body">
        <span>{product.brand || brandFor(product)}</span>
        <h3><a href={`/product/${product.id}`}>{product.name}</a></h3>
        <strong>{money(product.price)}</strong>
      </div>
    </article>
  );
}

function ProductSectionHeading({ eyebrow, title }) {
  return <div className="shop-product-section-heading"><p>{eyebrow}</p><h2>{title}</h2></div>;
}

function ProductCard({ product, categoryListing = false }) {
  const { addToCart, toggleWishlist, wishlist } = useShopStore();
  const [imageUnavailable, setImageUnavailable] = useState(!product.image);
  const saved = wishlist.some((item) => item.id === product.id);
  const discount = product.oldPrice ? Math.round((1 - product.price / product.oldPrice) * 100) : null;
  const savings = product.oldPrice ? product.oldPrice - product.price : null;
  const rating = Number(product.rating) || 4;
  const filledStars = Math.max(0, Math.min(5, Math.round(rating)));

  return (
    <article className="shop-product-card">
      <div className="shop-product-card__media">
        <Link href={`/product/${product.id}`} className="shop-product-card__img-link">
          {imageUnavailable
            ? <span className="shop-product-card__placeholder" role="img" aria-label={`${product.name} image unavailable`}>Image unavailable</span>
            : <img src={imageUrl(product.image, 560)} alt={product.name} loading="lazy" onError={() => setImageUnavailable(true)} />}
        </Link>
        {discount && <span className="shop-discount">−{discount}%</span>}
        <span className="shop-instock-badge">
          <i /> In Stock
        </span>
        <button
          className={`shop-heart${saved ? " is-saved" : ""}`}
          type="button"
          aria-label={`${saved ? "Remove" : "Add"} ${product.name} ${saved ? "from" : "to"} wishlist`}
          aria-pressed={saved}
          onClick={() => toggleWishlist(product)}
        >
          {saved ? "♥" : "♡"}
        </button>
      </div>
      <div className="shop-product-card__body">
        <span className="shop-product-category">{product.category}</span>
        <h3><Link href={`/product/${product.id}`}>{product.name}</Link></h3>
        <div className={`shop-rating${categoryListing ? " shop-rating--category" : ""}`}>
          {categoryListing ? (
            <>
              <span className="shop-rating__stars" aria-hidden="true">
                <span className="shop-rating__stars-filled">{"★".repeat(filledStars)}</span>
                <span className="shop-rating__stars-empty">{"☆".repeat(5 - filledStars)}</span>
              </span>
              <span className="shop-rating__value">{product.rating}</span>
              <small>({product.reviews})</small>
            </>
          ) : (
            <>
              <span className="shop-rating__stars">
                {"★".repeat(filledStars)}{"☆".repeat(5 - filledStars)}
              </span>
              <small>{product.rating} ({product.reviews})</small>
            </>
          )}
        </div>
        <div className="shop-card-price-row">
          <strong className="shop-card-price">{money(product.price)}</strong>
          {product.oldPrice && <del className="shop-card-old-price">{money(product.oldPrice)}</del>}
          {savings && <span className="shop-card-savings">Save {money(savings)}</span>}
        </div>
        <button className="shop-card-atc-btn" type="button" onClick={() => addToCart(product)}>
          🛒 Add to Cart
        </button>
        <Link className="shop-card-details-link" href={`/product/${product.id}`}>View Details</Link>
      </div>
    </article>
  );
}

function CartPage() {
  const { cart, setQuantity, removeFromCart, moveToWishlist, moveToCart, wishlist } = useShopStore();
  const [couponInput, setCouponInput] = useState("");
  const [couponApplied, setCouponApplied] = useState(false);
  const [couponMessage, setCouponMessage] = useState("");
  const subtotal = cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  const discount = couponApplied ? Math.round(subtotal * 0.1) : 0;
  const shipping = subtotal - discount >= 1999 || subtotal === 0 ? 0 : 99;
  const total = subtotal - discount + shipping;
  const applyCoupon = (event) => {
    event.preventDefault();
    if (couponInput.trim().toUpperCase() === "MITRA10") {
      setCouponApplied(true);
      setCouponMessage("MITRA10 applied — 10% off your order.");
    } else {
      setCouponApplied(false);
      setCouponMessage("That code didn’t work. Try MITRA10.");
    }
  };

  return (
    <div className="shop-container">
      <Breadcrumbs items={[{ label: "Cart" }]} />
      <div className="shop-page-title"><div><p className="shop-eyebrow">YOUR NEXT BUILD STARTS HERE</p><h1>Your shopping cart <span>({cart.reduce((sum, item) => sum + item.quantity, 0)})</span></h1><p>Review your picks and get ready to make something remarkable.</p></div><a className="shop-text-link" href="/landing-page-two">← Continue shopping</a></div>
      {!cart.length ? <EmptyState icon="♡" title="Your cart is waiting for a good idea" text="Explore our maker-approved essentials and find just the right starting point." action="Shop now" href="/landing-page-two" /> : (
        <div className="shop-cart-layout">
          <section className="shop-cart-items" aria-label="Cart items">
            {cart.map(({ product, quantity }) => {
              const saved = wishlist.some((item) => item.id === product.id);
              return <article className="shop-cart-item" key={product.id}>
                <a className="shop-cart-item__image" href={`/product/${product.id}`}><img src={imageUrl(product.image, 360)} alt={product.name} /></a>
                <div className="shop-cart-item__info"><span className="shop-product-category">{product.category}</span><h2><a href={`/product/${product.id}`}>{product.name}</a></h2><p>Variant: Standard <span>·</span> <b className="shop-stock shop-stock--inline"><i /> In stock</b></p><div className="shop-cart-item__actions"><div className="shop-quantity"><button aria-label={`Decrease ${product.name} quantity`} disabled={quantity <= 1} onClick={() => setQuantity(product.id, quantity - 1)}>−</button><span>{quantity}</span><button aria-label={`Increase ${product.name} quantity`} onClick={() => setQuantity(product.id, quantity + 1)}>+</button></div><button className="shop-inline-action" onClick={() => moveToWishlist(product)}>{saved ? "♡ Saved for later" : "♡ Save for later"}</button><button className="shop-inline-action shop-inline-action--muted" onClick={() => removeFromCart(product.id)}>Remove</button></div></div>
                <strong className="shop-cart-item__price">{money(product.price * quantity)}</strong>
              </article>;
            })}
            <a href="/landing-page-two" className="shop-continue">← Continue shopping</a>
          </section>
          <aside className="shop-summary"><h2>Order summary</h2><div className="shop-summary__line"><span>Subtotal</span><strong>{money(subtotal)}</strong></div><form className="shop-coupon" onSubmit={applyCoupon}><label htmlFor="coupon">Have a coupon?</label><div><input id="coupon" value={couponInput} onChange={(event) => setCouponInput(event.target.value)} placeholder="Enter code" /><button type="submit">Apply</button></div>{couponMessage && <small className={couponApplied ? "success" : "error"}>{couponMessage}</small>}</form><div className="shop-summary__line"><span>Discount</span><strong className="shop-savings">−{money(discount)}</strong></div><div className="shop-summary__line"><span>Shipping</span><strong>{shipping === 0 ? "Free" : money(shipping)}</strong></div>{shipping > 0 && <p className="shop-shipping-note">Free shipping on orders over ₹1,999</p>}<div className="shop-summary__total"><span>Total</span><strong>{money(total)}</strong></div><a className="shop-button shop-button--primary shop-checkout" href="/checkout">Proceed to Checkout <span>→</span></a><div className="shop-payment-note">🔒 Secure checkout · Taxes included</div></aside>
        </div>
      )}
      {wishlist.length > 0 && <section className="shop-cart-saved"><h2>Saved for later <span>{wishlist.length}</span></h2><div className="shop-product-grid shop-product-grid--four">{wishlist.slice(0, 4).map((product) => <div key={product.id}><ProductCard product={product} /><button className="shop-button shop-button--small shop-saved-add" onClick={() => moveToCart(product)}>Move to cart</button></div>)}</div></section>}
    </div>
  );
}

function WishlistPage() {
  const { wishlist, removeFromWishlist, moveToCart } = useShopStore();
  return <div className="shop-container"><Breadcrumbs items={[{ label: "Wishlist" }]} /><div className="shop-page-title"><div><p className="shop-eyebrow">THE GOOD IDEAS LIST</p><h1>Your wishlist <span>({wishlist.length})</span></h1><p>Keep your favorite finds close for the next time inspiration strikes.</p></div><a className="shop-text-link" href="/landing-page-two">Explore the shop ↗</a></div>
    {!wishlist.length ? <EmptyState icon="♡" title="Your wishlist is a blank canvas" text="Tap the heart on anything you love and it’ll be waiting here." action="Explore products" href="/landing-page-two" /> : <div className="shop-wishlist-grid">{wishlist.map((product) => {
      const discount = product.oldPrice ? Math.round((1 - product.price / product.oldPrice) * 100) : null;
      return <article className="shop-wishlist-card" key={product.id}><div className="shop-wishlist-card__media"><a href={`/product/${product.id}`}><img src={imageUrl(product.image, 560)} alt={product.name} /></a>{discount && <span className="shop-discount">{discount}% OFF</span>}<button type="button" className="shop-heart is-saved" aria-label={`Remove ${product.name} from wishlist`} onClick={() => removeFromWishlist(product.id)}>♥</button></div><div className="shop-wishlist-card__body"><span className="shop-product-category">{product.category}</span><h2><a href={`/product/${product.id}`}>{product.name}</a></h2><div className="shop-rating"><span>★★★★★</span><small>{product.rating} ({product.reviews})</small></div><div className="shop-wishlist-price"><strong>{money(product.price)}</strong>{product.oldPrice && <del>{money(product.oldPrice)}</del>}</div><p className="shop-stock"><span /> In stock</p><button className="shop-button shop-button--primary shop-wishlist-add" type="button" onClick={() => moveToCart(product)}>Move to Cart</button></div></article>;
    })}</div>}
  </div>;
}

function CategoryPage({ slug }) {
  const match = findCategoryBySlug(slug);
  const category = match?.category || pdfCategories[0];
  const initialSubcategory = match?.subcategory || null;

  const [activeSubSlug, setActiveSubSlug] = useState(initialSubcategory?.slug || null);

  useEffect(() => {
    const updatedMatch = findCategoryBySlug(slug);
    setActiveSubSlug(updatedMatch?.subcategory?.slug || null);
  }, [slug]);

  const activeSubcategory = useMemo(() => {
    if (!activeSubSlug || !category.subcategories) return null;
    return category.subcategories.find((s) => s.slug === activeSubSlug) || null;
  }, [activeSubSlug, category]);

  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [brand, setBrand] = useState("all");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [ratingFloor, setRatingFloor] = useState(0);
  const [sort, setSort] = useState("popular");
  const [filterOpen, setFilterOpen] = useState(false);
  const [departmentsExpanded, setDepartmentsExpanded] = useState(false);
  const [visibleCount, setVisibleCount] = useState(12);

  const baseProducts = useMemo(() => {
    let ids = [];
    if (activeSubcategory) {
      ids = activeSubcategory.productIds || [];
    } else {
      ids = category.productIds || [];
    }
    const result = [];
    const seen = new Set();
    for (const id of ids) {
      const p = allProducts.find((item) => item.id === id);
      if (p && !seen.has(p.id)) {
        seen.add(p.id);
        result.push(p);
      }
    }
    return result;
  }, [activeSubcategory, category]);

  const brands = useMemo(() => [...new Set(baseProducts.map(brandFor))], [baseProducts]);

  const filtered = useMemo(() => {
    const list = baseProducts.filter(
      (product) =>
        (!minPrice || product.price >= Number(minPrice)) &&
        (!maxPrice || product.price <= Number(maxPrice)) &&
        (brand === "all" || brandFor(product) === brand) &&
        (!ratingFloor || Number(product.rating) >= ratingFloor) &&
        (!inStockOnly || product.inStock !== false)
    );
    if (sort === "low") list.sort((a, b) => a.price - b.price);
    if (sort === "high") list.sort((a, b) => b.price - a.price);
    if (sort === "rating") list.sort((a, b) => Number(b.rating) - Number(a.rating));
    if (sort === "new") list.sort((a, b) => Number(Boolean(b.isNew)) - Number(Boolean(a.isNew)));
    if (sort === "popular") list.sort((a, b) => b.reviews - a.reviews);
    return list;
  }, [baseProducts, minPrice, maxPrice, brand, ratingFloor, inStockOnly, sort]);

  const resetFilters = () => {
    setMinPrice("");
    setMaxPrice("");
    setBrand("all");
    setRatingFloor(0);
    setInStockOnly(false);
  };

  const breadcrumbItems = [
    { label: "Shop", href: "/landing-page-two" },
    { label: category.name, href: activeSubcategory ? `/category/${category.slug}` : undefined },
  ];
  if (activeSubcategory) {
    breadcrumbItems.push({ label: activeSubcategory.name });
  }

  const pageTitle = activeSubcategory ? activeSubcategory.name : category.name;
  const pageDescription = activeSubcategory
    ? `Explore our verified selection of ${activeSubcategory.name} in the ${category.name} catalog.`
    : category.description;

  /* ---- Subcategory image mapping (Unsplash thumbnails by keyword) ---- */
  const subcatImages = {
    "raspberry-pi": "photo-1587825045005-5b02ecf2ff3c",
    "boards-compatible-with-arduino": "photo-1553406830-ef2513450d76",
    "nodemcu-esp": "photo-1558002038-1055907df827",
    "stm": "photo-1518770660439-4636190af475",
    "color-sensors": "photo-1519389950473-47ba0277781c",
    "current-sensors": "photo-1581092160562-40aa08e78837",
    "distance-sensors": "photo-1519389950473-47ba0277781c",
    "temperature-humidity-sensors": "photo-1519389950473-47ba0277781c",
    "ir-motion-sensors": "photo-1519389950473-47ba0277781c",
    "light-sensors": "photo-1509391366360-2e959784a276",
    "ics": "photo-1553406830-ef2513450d76",
    "resistors": "photo-1607604276583-eef5d076aa5f",
    "capacitors": "photo-1607604276583-eef5d076aa5f",
    "lithium-ion-battery-packs": "photo-1625842268584-8f3296236761",
    "batteries": "photo-1625842268584-8f3296236761",
    "adapters": "photo-1625842268584-8f3296236761",
    "chargers": "photo-1625842268584-8f3296236761",
    "iot-boards-and-modules": "photo-1558002038-1055907df827",
    "bluetooth": "photo-1558002038-1055907df827",
    "wireless": "photo-1558002038-1055907df827",
    "gps-modules": "photo-1558002038-1055907df827",
    "push-button-switches": "photo-1581092334651-ddf26d9a09d0",
    "relays": "photo-1581092334651-ddf26d9a09d0",
    "leds": "photo-1509391366360-2e959784a276",
    "led-strips-controllers": "photo-1509391366360-2e959784a276",
    "dc-motors": "photo-1581092160562-40aa08e78837",
    "servo-motors": "photo-1581092160562-40aa08e78837",
    "stepper-motors": "photo-1581092160562-40aa08e78837",
    "motor-drivers": "photo-1581092160562-40aa08e78837",
    "jumper-wires": "photo-1558494949-ef010cbdcc31",
    "power-cables": "photo-1558494949-ef010cbdcc31",
    "3d-printers-pens": "photo-1634838080334-28befa9efe80",
    "3d-printer-filaments": "photo-1634838080334-28befa9efe80",
    "3d-printer-parts": "photo-1634838080334-28befa9efe80",
    "smd-capacitors": "photo-1607604276583-eef5d076aa5f",
    "smd-resistors": "photo-1607604276583-eef5d076aa5f",
    "drone-controllers": "photo-1485827404703-89b55fcc595e",
    "drone-frames": "photo-1485827404703-89b55fcc595e",
    "drone-motors-sub": "photo-1485827404703-89b55fcc595e",
    "soldering-accessories": "photo-1581092160562-40aa08e78837",
    "multimeters": "photo-1581092160562-40aa08e78837",
    "tools": "photo-1581092160562-40aa08e78837",
    "oled": "photo-1597733336794-12d05021d510",
    "lcd": "photo-1597733336794-12d05021d510",
    "tft-touch": "photo-1597733336794-12d05021d510",
  };

  function getSubcatImage(sub) {
    if (subcatImages[sub.slug]) return imageUrl(subcatImages[sub.slug], 400);
    return imageUrl(category.image, 400);
  }

  const filters = (
    <div className="shop-filter-content">
      <div className="shop-filter-head">
        <h2>Filters</h2>
        <button type="button" onClick={resetFilters}>Clear all</button>
      </div>
      <fieldset>
        <legend>Price range</legend>
        <div className="shop-price-range">
          <label><span>Min</span><input type="number" min="0" placeholder="₹0" value={minPrice} onChange={(e) => setMinPrice(e.target.value)} /></label>
          <i>—</i>
          <label><span>Max</span><input type="number" min="0" placeholder="No limit" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} /></label>
        </div>
      </fieldset>
      {brands.length > 0 && (
        <fieldset>
          <legend>Brand</legend>
          <select value={brand} onChange={(e) => setBrand(e.target.value)}>
            <option value="all">All brands</option>
            {brands.map((b) => <option key={b}>{b}</option>)}
          </select>
        </fieldset>
      )}
      <fieldset>
        <legend>Availability</legend>
        <label className="shop-checkbox"><input type="checkbox" checked={inStockOnly} onChange={(e) => setInStockOnly(e.target.checked)} /> In stock only</label>
      </fieldset>
      <fieldset className="shop-rating-fieldset">
        <legend>Customer rating</legend>
        {[4, 3, 2].map((v) => (
          <label className={`shop-rating-filter${ratingFloor === v ? " is-selected" : ""}`} key={v}>
            <input type="radio" name="rating" aria-label={`${v} stars & up`} checked={ratingFloor === v} onChange={() => setRatingFloor(v)} />
            <span className="shop-rating-stars" aria-hidden="true">
              <span className="shop-rating-stars-filled">{"★".repeat(v)}</span>
              <span className="shop-rating-stars-empty">{"☆".repeat(5 - v)}</span>
            </span>
            <span>&amp; up</span>
          </label>
        ))}
        {ratingFloor > 0 && <button className="shop-rating-clear" type="button" onClick={() => setRatingFloor(0)}>Clear</button>}
      </fieldset>
      <fieldset>
        <legend>All Departments</legend>
        <div className="shop-cat-sidebar-list">
          {(departmentsExpanded ? pdfCategories : pdfCategories.slice(0, 5)).map((c) => (
            <a className={`shop-category-filter ${c.slug === category.slug ? "is-current" : ""}`} href={`/category/${c.slug}`} key={c.slug}>
              <span>{c.name}</span>
              <span className="shop-cat-filter-count">{c.productIds?.length || 0} ›</span>
            </a>
          ))}
        </div>
        {pdfCategories.length > 5 && <button className="shop-departments-toggle" type="button" aria-expanded={departmentsExpanded} onClick={() => setDepartmentsExpanded((expanded) => !expanded)}>{departmentsExpanded ? "Show fewer" : "Show more"}</button>}
      </fieldset>
    </div>
  );

  /* ---------- Determine view mode ----------
     - Main category page (no activeSubcategory): show Robu.in-style subcategory image grid
     - Subcategory drilled in (activeSubcategory set): show product listing with filters */
  const showSubcategoryGrid = !activeSubcategory && category.subcategories && category.subcategories.length > 0;
  const subcategoryGridClass = category.subcategories?.length < 6
    ? ` robu-subcat-grid--${category.subcategories.length}`
    : "";

  return (
    <div className="shop-container shop-category-page">
      <Breadcrumbs items={breadcrumbItems} />

      {/* ---- Category Heading (Robu.in style) ---- */}
      <h1 className="robu-cat-title">{pageTitle}</h1>

      {/* ---- Category Description Paragraphs ---- */}
      <div className="robu-cat-description">
        <p>{category.description}</p>
        {activeSubcategory ? (
          <p>
            Currently viewing <strong>{activeSubcategory.name}</strong> in {category.name}.
            Every listing is verified for quality and backed by <strong>Mitra Shop&apos;s maker-friendly support</strong>.
          </p>
        ) : (
          category.subcategories && category.subcategories.length > 0 && (
            <p>
              Browse our carefully organised subcategories below to find exactly what you need.
              Every listing is verified for quality and backed by <strong>Mitra Shop&apos;s maker-friendly support</strong>.
              {category.productIds && category.productIds.length > 0 && (
                <> We currently stock <strong>{category.productIds.length} product{category.productIds.length !== 1 ? "s" : ""}</strong> across this department.</>
              )}
            </p>
          )
        )}
      </div>

      {/* ======== VIEW A: Subcategory Image Grid (Robu.in layout) ======== */}
      {showSubcategoryGrid && (
        <div className={`robu-subcat-grid${subcategoryGridClass}`}>
          {category.subcategories.map((sub) => {
            const count = sub.productIds ? sub.productIds.length : 0;
            return (
              <a
                key={sub.slug}
                className="robu-subcat-card"
                href={`/category/${sub.slug}`}
                onClick={(e) => { e.preventDefault(); setActiveSubSlug(sub.slug); }}
              >
                <div className="robu-subcat-card__img">
                  <img src={getSubcatImage(sub)} alt={sub.name} loading="lazy" />
                </div>
                <span className="robu-subcat-card__name">{sub.name}</span>
                {count > 0 && <span className="robu-subcat-card__count">{count} product{count !== 1 ? "s" : ""}</span>}
              </a>
            );
          })}
        </div>
      )}

      {/* ======== VIEW B: Product Listing (subcategory drilled-in or no subcategories) ======== */}
      {!showSubcategoryGrid && (
        <>
          {/* Subcategory Navigation Pills */}
          {category.subcategories && category.subcategories.length > 0 && (
            <nav className="robu-subcat-pills" aria-label={`${category.name} subcategories`}>
              <button
                type="button"
                className={`robu-subcat-pill${!activeSubcategory ? " is-active" : ""}`}
                onClick={() => setActiveSubSlug(null)}
              >
                ← All {category.name}
              </button>
              {category.subcategories.map((sub) => {
                const count = sub.productIds ? sub.productIds.length : 0;
                const isActive = activeSubcategory?.slug === sub.slug;
                return (
                  <button
                    key={sub.slug}
                    type="button"
                    className={`robu-subcat-pill${isActive ? " is-active" : ""}`}
                    onClick={() => setActiveSubSlug(sub.slug)}
                  >
                    <span>{sub.name}</span>
                    {count > 0 && <b>{count}</b>}
                  </button>
                );
              })}
            </nav>
          )}

          {baseProducts.length === 0 ? (
            <div className="shop-category-empty-wrap">
              <div className="shop-coming-soon">
                <div className="shop-coming-soon__icon">📦</div>
                <h2>Products Coming Soon</h2>
                <p>
                  We are currently sourcing and testing authentic stock for{" "}
                  <strong>{pageTitle}</strong> according to our strict maker quality benchmarks.
                </p>
                <div className="shop-coming-soon__actions">
                  <a href="/landing-page-two" className="shop-button shop-button--primary">Explore In-Stock Items</a>
                  {activeSubcategory && (
                    <button type="button" className="shop-button shop-button--outline" onClick={() => setActiveSubSlug(null)}>
                      View All {category.name}
                    </button>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <>
              <div className="shop-category-toolbar">
                <div>
                  <strong>{filtered.length}</strong> {filtered.length === 1 ? "product" : "products"} available{" "}
                  <span>·</span> Genuine components with fast delivery
                </div>
                <div className="shop-category-controls">
                  <button className="shop-filter-toggle" type="button" aria-expanded={filterOpen} aria-controls="shop-filter-drawer" onClick={() => setFilterOpen(true)}>☷ Filters</button>
                  <label>
                    Sort by{" "}
                    <select value={sort} onChange={(e) => setSort(e.target.value)}>
                      <option value="popular">Popularity</option>
                      <option value="low">Price: Low to High</option>
                      <option value="high">Price: High to Low</option>
                      <option value="new">Newest Arrivals</option>
                      <option value="rating">Customer Rating</option>
                    </select>
                  </label>
                </div>
              </div>

              <div className="shop-category-layout">
                <aside className="shop-filter-sidebar">{filters}</aside>
                <section className="shop-category-results">
                  {filtered.length > 0 && filtered.length < 3 && (
                    <div className="robu-dept-balance__info">
                      <span className="shop-eyebrow">DEPARTMENT GUIDE</span>
                      <h2>About {pageTitle}</h2>
                      <p>{category.description}</p>
                      <div className="robu-dept-assurances">
                        <span>✓ Genuine Tested Hardware</span>
                        <span>✓ Fast PAN-India Dispatch</span>
                        <span>✓ Maker Technical Support</span>
                      </div>
                    </div>
                  )}
                  <div className="shop-product-grid">
                    {filtered.slice(0, visibleCount).map((product) => (
                      <ProductCard key={product.id} product={product} categoryListing />
                    ))}
                    {!filtered.length && (
                      <div className="shop-no-results">
                        <h2>No products match those filters</h2>
                        <p>Try clearing your price range or rating selection.</p>
                        <button className="shop-button shop-button--outline" type="button" onClick={resetFilters}>Clear filters</button>
                      </div>
                    )}
                  </div>
                  {filtered.length > visibleCount && (
                    <button className="shop-button shop-button--outline shop-load-more" type="button" onClick={() => setVisibleCount((c) => c + 12)}>Load more products</button>
                  )}

                  {filtered.length > 0 && filtered.length < 3 && activeSubcategory && (() => {
                        const shownIds = new Set(filtered.map((p) => p.id));
                        const siblingProducts = (category.productIds || [])
                          .filter((id) => !shownIds.has(id))
                          .map((id) => allProducts.find((item) => item.id === id))
                          .filter(Boolean);
                        if (siblingProducts.length === 0) return null;
                        return (
                          <section className="robu-dept-siblings">
                            <h3>More in {category.name}</h3>
                            <div className="shop-product-grid">
                              {siblingProducts.map((product) => (
                                <ProductCard key={product.id} product={product} categoryListing />
                              ))}
                            </div>
                          </section>
                        );
                  })()}
                </section>
              </div>
            </>
          )}
        </>
      )}

      {/* Categories with NO subcategories AND no products → Coming Soon */}
      {!category.subcategories?.length && category.productIds.length === 0 && (
        <div className="shop-category-empty-wrap">
          <div className="shop-coming-soon">
            <div className="shop-coming-soon__icon">📦</div>
            <h2>Products Coming Soon</h2>
            <p>We are currently sourcing and testing authentic stock for <strong>{pageTitle}</strong> according to our strict maker quality benchmarks.</p>
            <div className="shop-coming-soon__actions">
              <a href="/landing-page-two" className="shop-button shop-button--primary">Explore In-Stock Items</a>
              <a href="/category/development-boards" className="shop-button shop-button--outline">Browse Development Boards</a>
            </div>
          </div>
        </div>
      )}

      {filterOpen && (
        <div className="shop-drawer-backdrop" onClick={() => setFilterOpen(false)}>
          <aside className="shop-filter-drawer" id="shop-filter-drawer" role="dialog" aria-modal="true" aria-label="Product filters" onClick={(e) => e.stopPropagation()}>
            <button className="shop-drawer-close" type="button" onClick={() => setFilterOpen(false)} aria-label="Close filters">×</button>
            {filters}
            <button className="shop-button shop-button--primary shop-apply-filters" type="button" onClick={() => setFilterOpen(false)}>Show {filtered.length} products</button>
          </aside>
        </div>
      )}
    </div>
  );
}

function ProductPage({ slug }) {
  const router = useRouter();
  const product = allProducts.find((item) => item.id === slug);
  const { addToCart, toggleWishlist, wishlist } = useShopStore();
  const [activeImage, setActiveImage] = useState(0);
  const [recent, setRecent] = useState([]);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("description");
  const [selectedVariantIndex, setSelectedVariantIndex] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [compareSelected, setCompareSelected] = useState(false);
  const [pincode, setPincode] = useState("");
  const [pincodeMessage, setPincodeMessage] = useState("");
  const [shareMessage, setShareMessage] = useState("");
  const [imageLoading, setImageLoading] = useState(true);
  const [imageFailed, setImageFailed] = useState(false);
  const galleryColumnRef = useRef(null);
  const touchStartX = useRef(null);
  const gallery = product
    ? [...new Set([product.image, ...(Array.isArray(product.images) ? product.images : [])].filter(Boolean))]
    : [];
  const inventory = Number.isFinite(product?.stock) ? product.stock : product?.inventory;
  const hasStockData = Boolean(product && (
    Number.isFinite(product.stock)
    || Number.isFinite(product.inventory)
    || typeof product.available === "boolean"
    || typeof product.inStock === "boolean"
    || typeof product.availability === "string"
  ));
  const baseUnavailable = product && (
    product.available === false
    || product.inStock === false
    || inventory === 0
    || product.availability === "out_of_stock"
  );
  const variants = Array.isArray(product?.variants) && product.variants.length > 0
    ? product.variants
    : product?.model ? [{ name: product.model }] : [];
  const selectedVariant = variants[selectedVariantIndex] || variants[0];
  const selectedVariantUnavailable = typeof selectedVariant === "object" && selectedVariant !== null && (
    selectedVariant.available === false
    || selectedVariant.inStock === false
    || Number(selectedVariant.stock) === 0
  );
  const unavailable = Boolean(baseUnavailable || selectedVariantUnavailable);

  useEffect(() => {
    if (!product) return;
    try {
      const previous = JSON.parse(window.localStorage.getItem("mitra-shop-recent") || "[]");
      const next = [product.id, ...previous.filter((id) => id !== product.id)].slice(0, 5);
      window.localStorage.setItem("mitra-shop-recent", JSON.stringify(next));
      setRecent(next.filter((id) => id !== product.id).map((id) => allProducts.find((item) => item.id === id)).filter(Boolean));
    } catch (error) {
      console.error("Could not update recently viewed products.", error);
    }
  }, [product]);

  useEffect(() => {
    const header = document.querySelector(".l2-header");
    const updateStickyOffset = () => {
      const headerBottom = header?.getBoundingClientRect().bottom || 0;
      galleryColumnRef.current?.style.setProperty("--gallery-sticky-top", `${Math.max(16, headerBottom + 16)}px`);
    };
    const measureHeader = () => {
      const headerHeight = header?.getBoundingClientRect().height || 0;
      galleryColumnRef.current?.style.setProperty("--header-h", `${headerHeight}px`);
      updateStickyOffset();
    };
    measureHeader();
    window.addEventListener("scroll", updateStickyOffset, { passive: true });
    window.addEventListener("resize", measureHeader);
    return () => {
      window.removeEventListener("scroll", updateStickyOffset);
      window.removeEventListener("resize", measureHeader);
    };
  }, []);

  useEffect(() => {
    setImageLoading(true);
    setImageFailed(false);
  }, [activeImage, product?.id]);

  useEffect(() => {
    if (!zoomOpen || gallery.length === 0) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") setZoomOpen(false);
      if (event.key === "ArrowRight") setActiveImage((index) => (index + 1) % gallery.length);
      if (event.key === "ArrowLeft") setActiveImage((index) => (index - 1 + gallery.length) % gallery.length);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [zoomOpen, gallery.length]);

  if (!product) return <div className="shop-container shop-product-not-found"><Breadcrumbs items={[{ label: "Shop", href: "/landing-page-two" }, { label: "Product" }]} /><EmptyState icon="⌕" title="That product isn’t here" text="Explore the shop to find something for your next project." action="Explore products" href="/landing-page-two" /></div>;

  const saved = wishlist.some((item) => item.id === product.id);
  const savings = product.oldPrice ? product.oldPrice - product.price : null;
  const rating = Math.max(0, Math.min(5, Number(product.rating) || 0));
  const ratingStars = Math.max(0, Math.min(5, Math.round(rating)));
  const reviewCount = Number(product.reviews) || 0;
  const related = allProducts.filter((item) => item.id !== product.id && item.category === product.category);
  const frequentlyBought = Array.isArray(product.frequentlyBoughtTogether)
    ? product.frequentlyBoughtTogether.map((id) => allProducts.find((item) => item.id === id)).filter(Boolean)
    : [];
  const explicitlyRelated = Array.isArray(product.relatedProductIds)
    ? product.relatedProductIds.map((id) => allProducts.find((item) => item.id === id)).filter(Boolean)
    : [];
  const recentlyViewedRelated = recent.filter((item) => item.category === product.category);
  const recommendations = Array.from(new Map(
    [...frequentlyBought, ...explicitlyRelated, ...related, ...recentlyViewedRelated]
      .filter((item) => item && item.id !== product.id)
      .map((item) => [item.id, item])
  ).values()).slice(0, 12);
  const specifications = product.specifications && typeof product.specifications === "object"
    ? Object.entries(product.specifications)
    : [];
  const manufacturer = typeof product.manufacturer === "string"
    ? product.manufacturer
    : product.brand || brandFor(product);
  const manufacturerInfo = product.manufacturerInfo && typeof product.manufacturerInfo === "object"
    ? Object.entries(product.manufacturerInfo)
    : [];
  const specificationRows = [...specifications, ...manufacturerInfo];
  const features = Array.isArray(product.features)
    ? product.features
    : Array.isArray(product.highlights) ? product.highlights : [];
  const attachments = Array.isArray(product.attachments) ? product.attachments : [];
  const breakdown = product.ratingBreakdown && typeof product.ratingBreakdown === "object"
    ? product.ratingBreakdown
    : null;
  const ratingBreakdownTotal = breakdown
    ? [5, 4, 3, 2, 1].reduce((total, star) => total + (Number(breakdown[star] ?? breakdown[`${star}star`]) || 0), 0)
    : 0;
  const customerPhotos = Array.isArray(product.customerPhotos) ? product.customerPhotos : [];
  const customerReviews = Array.isArray(product.customerReviews) ? product.customerReviews : [];
  const prodCategory = getCategoryForProduct(product);
  const stockLabel = unavailable ? "Out of Stock" : hasStockData ? "In Stock" : "Availability not listed";
  const handleTouchStart = (event) => { touchStartX.current = event.touches[0]?.clientX ?? null; };
  const handleTouchEnd = (event) => {
    if (touchStartX.current === null || gallery.length < 2) return;
    const swipeDistance = event.changedTouches[0].clientX - touchStartX.current;
    if (Math.abs(swipeDistance) > 48) {
      setActiveImage((index) => (index + (swipeDistance < 0 ? 1 : -1) + gallery.length) % gallery.length);
    }
    touchStartX.current = null;
  };
  const checkPincode = (event) => {
    event.preventDefault();
    setPincodeMessage(/^\d{6}$/.test(pincode) ? "Delivery options and charges will be confirmed at checkout." : "Enter a valid 6-digit pincode.");
  };
  const shareProduct = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title: product.name, url: window.location.href });
        setShareMessage("Product shared.");
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(window.location.href);
        setShareMessage("Product link copied.");
      } else {
        setShareMessage("Sharing isn't available in this browser.");
      }
    } catch (error) {
      if (error?.name !== "AbortError") {
        console.error("Could not share this product.", error);
        setShareMessage("Could not share this product.");
      }
    }
  };
  const buyNow = () => {
    addToCart(product, quantity);
    window.setTimeout(() => router.push("/cart"), 50);
  };
  const reviewTabContent = (
    <>
      <div className="shop-product-review-summary">
        <div className="shop-product-review-score">
          <strong>{rating ? rating.toFixed(1) : "—"}</strong>
          <span aria-label={`${rating} out of 5 stars`}>{"★".repeat(ratingStars)}{"☆".repeat(5 - ratingStars)}</span>
          <small>Based on {reviewCount} ratings</small>
        </div>
        <div className="shop-product-review-breakdown">
          <h3>Rating breakdown</h3>
          {!breakdown && <small>Rating distribution is not available.</small>}
          {[5, 4, 3, 2, 1].map((star) => {
            const count = breakdown ? Number(breakdown[star] ?? breakdown[`${star}star`]) || 0 : null;
            const percent = count && ratingBreakdownTotal ? (count / ratingBreakdownTotal) * 100 : 0;
            return <div className="shop-product-review-bar" key={star}><span>{star}★</span><div><i style={{ width: `${percent}%` }} /></div><strong>{count === null ? "—" : count}</strong></div>;
          })}
        </div>
      </div>
      <div className="shop-product-photo-strip">
        {customerPhotos.length > 0
          ? customerPhotos.map((photo, index) => <div key={`${photo}-${index}`}><Image src={imageUrl(photo, 240)} alt={`Customer photo ${index + 1}`} fill sizes="100px" unoptimized loading="lazy" /></div>)
          : <p>No customer photos yet.</p>}
      </div>
      {customerReviews.length > 0
        ? <div className="shop-product-reviews-list">{customerReviews.map((review, index) => <article key={review.id || index}><strong>{review.author || "Verified customer"}</strong><span aria-label={`${review.rating || 5} out of 5 stars`}>{"★".repeat(Math.max(0, Math.min(5, Math.round(Number(review.rating) || 5))))}</span><p>{review.text || review.comment}</p></article>)}</div>
        : <div className="shop-product-empty-reviews"><span aria-hidden="true">▤</span><strong>No reviews yet</strong><p>Be the first verified customer to review this product.</p></div>}
    </>
  );
  const tabContent = activeTab === "description"
    ? <div className="shop-product-description-copy">
      <p>{product.description || "A detailed description is not available for this product yet."}</p>
      <h3>Key features</h3>
      {features.length > 0
        ? <ul>{features.map((feature, index) => <li key={`${feature}-${index}`}>{typeof feature === "string" ? feature : feature.name || feature.label}</li>)}</ul>
        : <p className="shop-product-empty-copy">Product highlights will be added soon.</p>}
    </div>
    : activeTab === "specifications"
      ? specificationRows.length > 0
        ? <div className="shop-product-specifications">{specificationRows.map(([label, value], index) => <div className="shop-product-specifications__row" key={label} data-alternate={index % 2 === 1}><span>{label}</span><strong>{Array.isArray(value) ? value.join(", ") : String(value)}</strong></div>)}</div>
        : <div className="shop-product-specifications">
          {[["Brand", manufacturer], ["Category", product.category], ["SKU", product.sku || "Not listed"]].map(([label, value], index) => <div className="shop-product-specifications__row" key={label} data-alternate={index % 2 === 1}><span>{label}</span><strong>{value}</strong></div>)}
          <p className="shop-product-empty-copy">Detailed specifications are not available yet.</p>
        </div>
      : activeTab === "warranty"
        ? <div className="shop-product-warranty-copy"><strong>{product.warranty || "Warranty information"}</strong><p>{product.warrantyDetails || "Warranty coverage and terms will be confirmed with your order. Contact Mitra Shop support for assistance."}</p></div>
        : activeTab === "reviews"
          ? reviewTabContent
          : activeTab === "qa"
            ? Array.isArray(product.questions) && product.questions.length > 0
              ? <div className="shop-product-qa-list">{product.questions.map((item, index) => <article key={item.id || index}><strong>Q: {item.question || item.q}</strong><p>{item.answer || item.a || "Answer pending."}</p></article>)}</div>
              : <p className="shop-product-empty-copy">No questions have been asked about this product yet.</p>
            : attachments.length > 0
              ? <ul className="shop-product-attachments">{attachments.map((attachment, index) => {
                const name = typeof attachment === "string" ? attachment : attachment.name || attachment.label || `Attachment ${index + 1}`;
                const href = typeof attachment === "object" ? attachment.url || attachment.href : null;
                return <li key={`${name}-${index}`}>{href ? <a href={href} target="_blank" rel="noreferrer">{name}</a> : name}</li>;
              })}</ul>
              : <p className="shop-product-empty-copy">No attachments are available for this product.</p>;

  return (
    <div className="shop-container shop-product-page">
      <Breadcrumbs items={[{ label: "Shop", href: "/landing-page-two" }, { label: prodCategory.name, href: `/category/${prodCategory.slug}` }, { label: product.name }]} />
      <div className="shop-product-detail">
        <aside className="shop-product-gallery-sticky" ref={galleryColumnRef}>
          <div className={`shop-gallery-layout${gallery.length > 0 ? " has-thumbnails" : ""}`}>
            {gallery.length > 0 && (
              <div className="shop-gallery__thumbs" aria-label="Product images">
                {gallery.map((image, index) => (
                  <button key={`${image}-${index}`} className={activeImage === index ? "is-active" : ""} type="button" onClick={() => setActiveImage(index)} aria-label={`View product image ${index + 1}`} aria-pressed={activeImage === index}>
                    <Image src={imageUrl(image, 180)} alt="" fill sizes="64px" unoptimized loading="lazy" />
                  </button>
                ))}
              </div>
            )}
            <div className="shop-gallery__main" onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd}>
              {gallery.length > 0 && !imageFailed
                ? <>
                  {imageLoading && <div className="shop-product-image-skeleton" aria-hidden="true" />}
                  <Image src={imageUrl(gallery[activeImage], 1100)} alt={product.name} fill sizes="(min-width: 1024px) 40vw, 100vw" unoptimized loading="eager" onLoad={() => setImageLoading(false)} onError={() => { setImageLoading(false); setImageFailed(true); }} />
                </>
                : <div className="shop-gallery__unavailable" role="img" aria-label={`${product.name} image unavailable`}>Product image unavailable</div>}
              <div className="shop-gallery-actions">
                <button className={`shop-gallery-action${saved ? " is-saved" : ""}`} type="button" aria-label={`${saved ? "Remove" : "Add"} ${product.name} ${saved ? "from" : "to"} wishlist`} aria-pressed={saved} onClick={() => toggleWishlist(product)}>{saved ? "♥" : "♡"}</button>
                <button className="shop-gallery-action" type="button" aria-label={`Share ${product.name}`} onClick={shareProduct}>↗</button>
                {shareMessage && <span className="shop-share-status" role="status">{shareMessage}</span>}
              </div>
              <span className="shop-gallery-counter">{activeImage + 1} / {Math.max(1, gallery.length)}</span>
              {gallery.length > 1 && <div className="shop-gallery-dots" aria-label="Select product image">{gallery.map((image, index) => <button key={`${image}-dot-${index}`} className={activeImage === index ? "is-active" : ""} type="button" aria-label={`Show image ${index + 1}`} aria-pressed={activeImage === index} onClick={() => setActiveImage(index)} />)}</div>}
              {gallery.length > 1 && <button className="shop-gallery-nav shop-gallery-nav--previous" type="button" aria-label="Previous product image" onClick={() => setActiveImage((index) => (index - 1 + gallery.length) % gallery.length)}>‹</button>}
              {gallery.length > 1 && <button className="shop-gallery-nav shop-gallery-nav--next" type="button" aria-label="Next product image" onClick={() => setActiveImage((index) => (index + 1) % gallery.length)}>›</button>}
              {gallery.length > 0 && <button className="shop-gallery-zoom" type="button" aria-label={`Zoom in on ${product.name}`} onClick={() => setZoomOpen(true)}>⌕</button>}
            </div>
          </div>
        </aside>

        <div className="shop-product-content">
          <section className="shop-product-overview">
            <div className="shop-product-overview__topline">
              <span className="shop-product-brand">{manufacturer}</span>
              <span className={`shop-product-stock${unavailable ? " is-unavailable" : !hasStockData ? " is-unknown" : ""}`}><i />{stockLabel}</span>
            </div>
            <h1>{product.name}</h1>
            <div className="shop-product-rating"><span aria-label={`${rating} out of 5 stars`}>{"★".repeat(ratingStars)}{"☆".repeat(5 - ratingStars)}</span><strong>{rating ? rating.toFixed(1) : "—"}</strong><a href="#product-information-panel" onClick={() => setActiveTab("reviews")}>{reviewCount} reviews</a><small>SKU: {product.sku || "Not listed"}</small></div>
            <div className="shop-product-price-card">
              <div className="shop-product-price-card__main">
                <strong>{money(product.price)}</strong>
                {product.oldPrice && <del>{money(product.oldPrice)}</del>}
                {savings > 0 && <span>Save {money(savings)}</span>}
              </div>
              <small>Inclusive of all taxes</small>
            </div>
          </section>

          {variants.length > 0 && <div className="shop-product-variant-block">
            <span className="shop-product-field-label">Model / variant</span>
            <div className="shop-product-variant-pills">{variants.map((variant, index) => {
              const name = typeof variant === "string" ? variant : variant.name || `Option ${index + 1}`;
              const isUnavailable = typeof variant === "object" && variant !== null && (variant.available === false || variant.inStock === false || Number(variant.stock) === 0);
              return <button key={name} type="button" className={`${selectedVariantIndex === index ? "is-selected" : ""}${isUnavailable ? " is-unavailable" : ""}`} disabled={isUnavailable} aria-pressed={selectedVariantIndex === index} onClick={() => setSelectedVariantIndex(index)}>{name}</button>;
            })}</div>
          </div>}

          <div className="shop-product-meta">
            <span><strong>Brand</strong>{manufacturer}</span>
            <span><strong>Category</strong>{product.category}</span>
          </div>
          {specificationRows.length > 0 && <div className="shop-product-spec-preview">
            {specificationRows.slice(0, 3).map(([label, value]) => <span key={label}><strong>{label}</strong>{Array.isArray(value) ? value.join(", ") : String(value)}</span>)}
          </div>}
          {unavailable && <p className="shop-unavailable-note">This item cannot be added to your cart right now.</p>}

          <div className="shop-product-purchase-row">
            <div className="shop-product-quantity" aria-label="Quantity selector">
              <button type="button" aria-label="Decrease quantity" disabled={quantity <= 1} onClick={() => setQuantity((value) => Math.max(1, value - 1))}>−</button>
              <span aria-live="polite">{quantity}</span>
              <button type="button" aria-label="Increase quantity" onClick={() => setQuantity((value) => value + 1)}>+</button>
            </div>
            <button className="shop-product-outline-action" type="button" aria-pressed={saved} onClick={() => toggleWishlist(product)}>{saved ? "♥ Saved" : "♡ Wishlist"}</button>
            <button className={`shop-product-outline-action${compareSelected ? " is-selected" : ""}`} type="button" aria-pressed={compareSelected} onClick={() => setCompareSelected((selected) => !selected)}>{compareSelected ? "✓ Compared" : "⇄ Compare"}</button>
          </div>
          <div className="shop-product-cta-row">
            <button className="shop-product-add-button" type="button" disabled={unavailable} onClick={() => addToCart(product, quantity)}>Add to Cart</button>
            <button className="shop-product-buy-button" type="button" disabled={unavailable} onClick={buyNow}>Buy Now</button>
          </div>

          <section className="shop-product-delivery-card">
            <form onSubmit={checkPincode}>
              <label htmlFor="product-pincode">Check delivery to your pincode</label>
              <div><input id="product-pincode" inputMode="numeric" autoComplete="postal-code" maxLength={6} pattern="[0-9]{6}" value={pincode} onChange={(event) => { setPincode(event.target.value.replace(/\D/g, "")); setPincodeMessage(""); }} placeholder="Enter 6-digit pincode" /><button type="submit">Check</button></div>
              <small role="status">{pincodeMessage || "Enter your pincode to check delivery options."}</small>
            </form>
          </section>

          <div className="shop-product-service-grid">
            <div><span aria-hidden="true">↗</span><strong>Delivery</strong><small>Across India</small></div>
            <div><span aria-hidden="true">♢</span><strong>{product.warranty || "Warranty"}</strong><small>{product.warrantyDetails ? "Coverage details" : "Check product terms"}</small></div>
            <div><span aria-hidden="true">♧</span><strong>Expert support</strong><small>Here to help</small></div>
            <div><span aria-hidden="true">▤</span><strong>Bulk orders</strong><small><a href="/landing-page-two#support">Enquire with us</a></small></div>
          </div>
        </div>
      </div>

      <section className="shop-product-information">
        <div className="shop-product-tabs" role="tablist" aria-label="Product information">
          {[["description", "Description"], ["specifications", "Specifications"], ["warranty", "Warranty"], ["reviews", "Reviews"], ["qa", "Q&A"], ["attachments", "Attachments"]].map(([id, label]) => <button key={id} id={`product-tab-${id}`} className={activeTab === id ? "is-active" : ""} type="button" role="tab" aria-selected={activeTab === id} aria-controls="product-information-panel" onClick={() => setActiveTab(id)}>{label}</button>)}
        </div>
        <div className="shop-product-information-panel" id="product-information-panel" role="tabpanel" aria-labelledby={`product-tab-${activeTab}`}>{tabContent}</div>
      </section>

      <section className="shop-product-recommendations">
        <p>SIMILAR RECOMMENDATIONS</p>
        <h2>You might also like</h2>
        {recommendations.length > 0
          ? <div className="shop-recommendation-grid">{recommendations.map((item) => <CompactProductCard key={item.id} product={item} />)}</div>
          : <p className="shop-product-empty-copy">Related products are not available yet.</p>}
      </section>

      <div className="shop-product-mobile-actions">
        <button className="shop-product-add-button" type="button" disabled={unavailable} onClick={() => addToCart(product, quantity)}>Add to Cart</button>
        <button className="shop-product-buy-button" type="button" disabled={unavailable} onClick={buyNow}>Buy Now</button>
      </div>

      {zoomOpen && gallery.length > 0 && (
        <div className="shop-image-lightbox" role="dialog" aria-modal="true" aria-label={`${product.name} image viewer`} onClick={() => setZoomOpen(false)}>
          <button className="shop-image-lightbox__close" type="button" aria-label="Close image viewer" onClick={() => setZoomOpen(false)}>×</button>
          <div className="shop-product-zoom-image" onClick={(event) => event.stopPropagation()}><Image src={imageUrl(gallery[activeImage], 1600)} alt={product.name} fill sizes="90vw" unoptimized loading="lazy" /></div>
          {gallery.length > 1 && <button className="shop-gallery-nav shop-gallery-nav--previous" type="button" aria-label="Previous product image" onClick={(event) => { event.stopPropagation(); setActiveImage((index) => (index - 1 + gallery.length) % gallery.length); }}>‹</button>}
          {gallery.length > 1 && <button className="shop-gallery-nav shop-gallery-nav--next" type="button" aria-label="Next product image" onClick={(event) => { event.stopPropagation(); setActiveImage((index) => (index + 1) % gallery.length); }}>›</button>}
        </div>
      )}
    </div>
  );
}

export default function ShopPage({ type, slug }) {
  if (type === "product") return <PageFrame><ProductPage key={slug} slug={slug} /></PageFrame>;
  const isCategoryPage = type !== "cart" && type !== "wishlist";
  return <PageFrame categoryPage={isCategoryPage}>{type === "cart" ? <CartPage /> : type === "wishlist" ? <WishlistPage /> : <CategoryPage slug={slug} />}</PageFrame>;
}
