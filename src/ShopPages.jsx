"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { Footer, Header } from "./LandingPageTwo.jsx";
import { useShopStore } from "./ShopStore.jsx";
import { getCartProductKey, getProductStockLimit } from "./lib/cartStock.js";
import { getDefaultProjectKitOption, getProjectFromPrice, getProjectKitOptions } from "./lib/projectKitOptions.js";
import { parseSpecifications } from "./lib/productSpecifications.js";
import { cleanSpecificationItem, renderPlainDescription } from "./lib/productDisplayFormat.js";
import { pdfCategories, findCategoryBySlug } from "./categoriesData.js";
import { findCatalogCategoryMatch, productImageUrl, useStorefrontData } from "./StorefrontData.jsx";
import CategoryLanding from "./CategoryLanding.jsx";
import LeafCategoryListing from "./LeafCategoryListing.jsx";

const imageUrl = (image, width = 900) => productImageUrl(image, width, 85);
const money = (amount) => `₹${amount.toLocaleString("en-IN")}`;

function getCategoryForProduct(product) {
  if (product?.categorySlug) {
    return {
      name: product.category,
      slug: product.categorySlug,
      subcategoryName: product.subcategory || "",
      subcategorySlug: product.subcategorySlug || "",
    };
  }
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

function PageFrame({ children, categoryPage = false, categoryLanding = false }) {
  return <div className="shop-page-frame"><Header /><main className={`shop-main${categoryPage ? " shop-main--category" : ""}${categoryLanding ? " shop-main--category-landing" : ""}`}>{children}</main><Footer /></div>;
}

function Breadcrumbs({ items }) {
  return <nav className="shop-breadcrumbs" aria-label="Breadcrumb"><a href="/landing-page-two">Home</a>{items.map((item, index) => <span key={`${item.label}-${index}`}><i>/</i>{item.href ? <a href={item.href}>{item.label}</a> : <strong>{item.label}</strong>}</span>)}</nav>;
}

function EmptyState({ icon, title, text, action, href }) {
  return <section className="shop-empty"><span className="shop-empty__icon">{icon}</span><h2>{title}</h2><p>{text}</p><a className="shop-button shop-button--primary" href={href}>{action}</a></section>;
}

function CompactProductCard({ product }) {
  const { getCartQuantity, toggleWishlist, wishlist } = useShopStore();
  const saved = wishlist.some((item) => item.id === product.id);
  const cartQuantity = getCartQuantity(product.id);

  return (
    <article className="shop-recommendation-card">
      <div className="shop-recommendation-card__media">
        <Link href={`/product/${product.id}`} aria-label={`View ${product.name}`}>
          {product.image
            ? <Image src={imageUrl(product.image, 480)} alt={product.name} fill sizes="(min-width: 1280px) 16vw, (min-width: 768px) 25vw, 50vw" unoptimized loading="lazy" />
            : <span className="shop-recommendation-card__placeholder" role="img" aria-label={`${product.name} image unavailable`}>Image unavailable</span>}
        </Link>
        {product.sponsored && <span className="shop-recommendation-card__sponsored">Sponsored</span>}
        <button className={`shop-recommendation-card__heart${saved ? " is-saved" : ""}`} type="button" aria-label={`${saved ? "Remove" : "Add"} ${product.name} ${saved ? "from" : "to"} wishlist`} aria-pressed={saved} onClick={() => toggleWishlist(product)}>{saved ? "♥" : "♡"}</button>
      </div>
      <div className="shop-recommendation-card__body">
        <span>{product.brand || brandFor(product)}</span>
        <h3 title={product.name}><Link href={`/product/${product.id}`}>{(product.shortName && product.shortName.trim()) || product.name}</Link></h3>
        <strong>{money(product.price)}</strong>
        {cartQuantity > 0 && <small className="shop-in-cart-indicator">In cart: {cartQuantity}</small>}
      </div>
    </article>
  );
}

function ProductSectionHeading({ eyebrow, title }) {
  return <div className="shop-product-section-heading"><p>{eyebrow}</p><h2>{title}</h2></div>;
}

function ProductCard({ product, categoryListing = false }) {
  const { addToCart, getCartQuantity, toggleWishlist, wishlist } = useShopStore();
  const [imageUnavailable, setImageUnavailable] = useState(!product.image);
  const saved = wishlist.some((item) => item.id === product.id);
  const cartQuantity = getCartQuantity(product.id);
  const stockLimit = getProductStockLimit(product);
  const inStock = stockLimit === null || stockLimit > 0;
  const discount = product.oldPrice ? Math.round((1 - product.price / product.oldPrice) * 100) : null;
  const savings = product.oldPrice ? product.oldPrice - product.price : null;
  const cardPrice = product.type === "project" ? getProjectFromPrice(product) : product.price;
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
        <span className={`shop-instock-badge${inStock ? "" : " is-unavailable"}`}>
          <i /> {inStock ? "In Stock" : "Out of Stock"}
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
        <h3 title={product.name}><Link href={`/product/${product.id}`}>{(product.shortName && product.shortName.trim()) || product.name}</Link></h3>
        {product.shortDescription && <p className="shop-product-card__desc">{product.shortDescription}</p>}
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
          <strong className="shop-card-price">{product.type === "project" ? `From ${money(cardPrice)}` : money(product.price)}</strong>
          {product.type !== "project" && product.oldPrice && <del className="shop-card-old-price">{money(product.oldPrice)}</del>}
          {savings && <span className="shop-card-savings">Save {money(savings)}</span>}
        </div>
        {cartQuantity > 0 && <small className="shop-in-cart-indicator">In cart: {cartQuantity}</small>}
        <button className="shop-card-atc-btn" type="button" disabled={!inStock} onClick={() => addToCart(product)}>
          🛒 Add to Cart
        </button>
        <Link className="shop-card-details-link" href={`/product/${product.id}`}>View Details</Link>
      </div>
    </article>
  );
}

function CartPage() {
  const { cart, setQuantity, removeFromCart, moveToWishlist, moveToCart, migrateCartItem, wishlist, showToast } = useShopStore();
  const { products: storefrontProducts, loading: catalogLoading, isFallback } = useStorefrontData();
  const productsById = useMemo(() => new Map(storefrontProducts.map((product) => [product.id, product])), [storefrontProducts]);
  const [couponInput, setCouponInput] = useState("");
  const [couponApplied, setCouponApplied] = useState(false);
  const [couponMessage, setCouponMessage] = useState("");
  function getCurrentCartProduct(cartProduct) {
    if (catalogLoading || isFallback) return cartProduct;
    const currentProduct = productsById.get(cartProduct.id);
    if (!currentProduct) return null;
    const selectedKitOption = cartProduct.selectedKitOption
      || (currentProduct.type === "project" ? getDefaultProjectKitOption(currentProduct) : null);
    if (!selectedKitOption) return currentProduct;
    const currentOption = getProjectKitOptions(currentProduct).find((option) => String(option.id || option._id || "standard") === String(selectedKitOption.id));
    if (!currentOption) return {
      ...cartProduct,
      selectedKitOption: { ...selectedKitOption, enabled: false, stock: 0 },
      stock: 0,
    };
    return {
      ...currentProduct,
      price: currentOption.price,
      oldPrice: currentOption.mrp ?? undefined,
      mrp: currentOption.mrp ?? undefined,
      stock: currentOption.stock ?? null,
      inStock: currentOption.enabled !== false && (currentOption.stock === null || currentOption.stock > 0),
      sku: currentOption.sku || "",
      included: currentOption.includes || [],
      selectedKitOption: { ...currentOption, id: String(currentOption.id || currentOption._id || "standard") },
    };
  }

  useEffect(() => {
    if (catalogLoading || isFallback) return;
    for (const { product, quantity } of cart) {
      const currentProduct = getCurrentCartProduct(product);
      if (currentProduct) {
        const selectedOption = currentProduct.selectedKitOption;
        if (product.type === "project" && !product.selectedKitOption) {
          migrateCartItem(product, currentProduct, quantity);
          continue;
        }
        if (selectedOption && (selectedOption.enabled === false || selectedOption.stock === 0)) continue;
        setQuantity(product.id, quantity, currentProduct, selectedOption?.id || "");
      } else {
        removeFromCart(product.id, product.selectedKitOption?.id || "");
        showToast(`${product.name} is no longer available and was removed from your cart.`);
      }
    }
  }, [cart, catalogLoading, isFallback, productsById, removeFromCart, setQuantity, showToast, migrateCartItem]);
  const currentCart = cart.map((item) => ({ ...item, product: getCurrentCartProduct(item.product) || item.product }));
  const subtotal = currentCart.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  const unavailableInCart = currentCart.some(({ product }) => product.selectedKitOption
    && (product.selectedKitOption.enabled === false || product.selectedKitOption.stock === 0));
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
            {currentCart.map(({ product: currentProduct, quantity }) => {
              const saved = wishlist.some((item) => item.id === currentProduct.id);
              const stockLimit = getProductStockLimit(currentProduct);
              const kitOptionId = currentProduct.selectedKitOption?.id || "";
              const optionUnavailable = currentProduct.selectedKitOption
                && (currentProduct.selectedKitOption.enabled === false || currentProduct.selectedKitOption.stock === 0);
              return <article className="shop-cart-item" key={getCartProductKey(currentProduct.id, kitOptionId)}>
                <a className="shop-cart-item__image" href={`/product/${currentProduct.id}`}><img src={imageUrl(currentProduct.image, 360)} alt={currentProduct.name} /></a>
                <div className="shop-cart-item__info"><span className="shop-product-category">{currentProduct.category}</span><h2><a href={`/product/${currentProduct.id}`}>{currentProduct.name}</a></h2>{currentProduct.selectedKitOption && <p className="shop-cart-item__kit">{currentProduct.selectedKitOption.name}</p>}<p><b className={`shop-stock shop-stock--inline${optionUnavailable || stockLimit === 0 ? " is-unavailable" : ""}`}><i /> {optionUnavailable || stockLimit === 0 ? "Out of stock or unavailable" : stockLimit !== null && stockLimit <= 5 ? `Only ${stockLimit} left` : "In stock"}</b></p>{optionUnavailable && <p className="shop-cart-item__error" role="alert">This kit option is no longer available. Remove it or choose another option.</p>}<div className="shop-cart-item__actions"><div className="shop-quantity"><button type="button" aria-label={`Decrease ${currentProduct.name} quantity`} disabled={quantity <= 1} onClick={() => setQuantity(currentProduct.id, quantity - 1, currentProduct, kitOptionId)}>−</button><span>{quantity}</span><button type="button" aria-label={`Increase ${currentProduct.name} quantity`} disabled={catalogLoading || optionUnavailable || (stockLimit !== null && quantity >= stockLimit)} onClick={() => setQuantity(currentProduct.id, quantity + 1, currentProduct, kitOptionId)}>+</button></div><button className="shop-inline-action" type="button" onClick={() => moveToWishlist(currentProduct)}>{saved ? "♡ Saved for later" : "♡ Save for later"}</button><button className="shop-inline-action shop-inline-action--muted" type="button" onClick={() => removeFromCart(currentProduct.id, kitOptionId)}>Remove</button></div></div>
                <strong className="shop-cart-item__price">{money(currentProduct.price * quantity)}</strong>
              </article>;
            })}
            <a href="/landing-page-two" className="shop-continue">← Continue shopping</a>
          </section>
          <aside className="shop-summary"><h2>Order summary</h2><div className="shop-summary__line"><span>Subtotal</span><strong>{money(subtotal)}</strong></div><form className="shop-coupon" onSubmit={applyCoupon}><label htmlFor="coupon">Have a coupon?</label><div><input id="coupon" value={couponInput} onChange={(event) => setCouponInput(event.target.value)} placeholder="Enter code" /><button type="submit">Apply</button></div>{couponMessage && <small className={couponApplied ? "success" : "error"}>{couponMessage}</small>}</form><div className="shop-summary__line"><span>Discount</span><strong className="shop-savings">−{money(discount)}</strong></div><div className="shop-summary__line"><span>Shipping</span><strong>{shipping === 0 ? "Free" : money(shipping)}</strong></div>{shipping > 0 && <p className="shop-shipping-note">Free shipping on orders over ₹1,999</p>}<div className="shop-summary__total"><span>Total</span><strong>{money(total)}</strong></div>{unavailableInCart && <p className="shop-cart-item__error" role="alert">One or more selected kit options are unavailable. Remove them or select another option before checkout.</p>}<a className={`shop-button shop-button--primary shop-checkout${unavailableInCart ? " is-disabled" : ""}`} aria-disabled={unavailableInCart} href={unavailableInCart ? undefined : "/checkout"}>Proceed to Checkout <span>→</span></a><div className="shop-payment-note">🔒 Secure checkout · Taxes included</div></aside>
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
  const { categories: catalogCategories, products: allProducts, loading } = useStorefrontData();
  const match = findCatalogCategoryMatch(catalogCategories, slug) || (!loading && findCategoryBySlug(slug));
  const category = match?.category || catalogCategories[0] || pdfCategories[0];
  const activeSubcategory = match?.subcategory || null;
  const parentSubcategory = match?.parentSubcategory || null;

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
  if (parentSubcategory) {
    breadcrumbItems.push({ label: parentSubcategory.name, href: `/category/${parentSubcategory.slug}` });
  }
  if (activeSubcategory) {
    breadcrumbItems.push({ label: activeSubcategory.name });
  }

  const pageTitle = activeSubcategory ? activeSubcategory.name : category.name;
  const pageDescription = activeSubcategory
    ? `Explore our verified selection of ${activeSubcategory.name} in the ${parentSubcategory?.name || category.name} catalog.`
    : category.description;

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
      {(activeSubcategory || category.subcategories?.length > 0) && (
        <fieldset>
          <legend>All Departments</legend>
          <div className="shop-cat-sidebar-list">
            {(departmentsExpanded ? catalogCategories : catalogCategories.slice(0, 5)).map((c) => (
              <Link className={`shop-category-filter ${c.slug === category.slug ? "is-current" : ""}`} href={`/category/${c.slug}`} key={c.slug}>
                <span>{c.name}</span>
                <span className="shop-cat-filter-count">{c.productIds?.length || 0} ›</span>
              </Link>
            ))}
          </div>
          {catalogCategories.length > 5 && <button className="shop-departments-toggle" type="button" aria-expanded={departmentsExpanded} onClick={() => setDepartmentsExpanded((expanded) => !expanded)}>{departmentsExpanded ? "Show fewer" : "Show more"}</button>}
        </fieldset>
      )}
    </div>
  );

  const subcategoryItems = parentSubcategory?.subcategories || category.subcategories || [];
  const subcategoryScope = parentSubcategory || category;
  const nestedSubcategories = !parentSubcategory ? activeSubcategory?.subcategories || [] : [];
  const productGrid = (
    <div className={`shop-product-grid${category.slug === "ready-made-projects" ? " shop-product-grid--projects" : ""}`}>
      {filtered.slice(0, visibleCount).map((product) => (
        <ProductCard key={product.id} product={product} categoryListing />
      ))}
      {!filtered.length && (
        <div className="shop-no-results">
          <h2>{baseProducts.length ? "No products match your filters" : "No products listed yet"}</h2>
          <p>
            {baseProducts.length
              ? "Adjust your filters to see more products in this category."
              : `We’re preparing ${pageTitle} products for the Mitra Shop catalog.`}
          </p>
          {baseProducts.length > 0 && (
            <button className="shop-button shop-button--outline" type="button" onClick={resetFilters}>Clear filters</button>
          )}
        </div>
      )}
    </div>
  );
  const departmentGuide = (
    <section className="robu-dept-balance__info shop-category-guide" aria-labelledby="shop-department-guide-title">
      <div className="shop-category-guide__copy">
        <span className="shop-eyebrow">DEPARTMENT GUIDE</span>
        <h2 id="shop-department-guide-title">About {pageTitle}</h2>
      </div>
      <div className="robu-dept-assurances">
        <span>✓ Genuine Tested Hardware</span>
        <span>✓ Fast PAN-India Dispatch</span>
        <span>✓ Maker Technical Support</span>
      </div>
    </section>
  );

  const categoryProductListing = (
    <>
      <div className="shop-category-toolbar">
        <div>
          <strong>{filtered.length}</strong> {filtered.length === 1 ? "product" : "products"} available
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
        <section className="shop-category-results" aria-label={`${pageTitle} products`}>
          {productGrid}
          {filtered.length > visibleCount && (
            <button className="shop-button shop-button--outline shop-load-more" type="button" onClick={() => setVisibleCount((count) => count + 12)}>Load more products</button>
          )}
        </section>
      </div>

      {filterOpen && (
        <div className="shop-drawer-backdrop" onClick={() => setFilterOpen(false)}>
          <aside className="shop-filter-drawer" id="shop-filter-drawer" role="dialog" aria-modal="true" aria-label="Product filters" onClick={(e) => e.stopPropagation()}>
            <button className="shop-drawer-close" type="button" onClick={() => setFilterOpen(false)} aria-label="Close filters">×</button>
            {filters}
            <button className="shop-button shop-button--primary shop-apply-filters" type="button" onClick={() => setFilterOpen(false)}>Show {filtered.length} products</button>
          </aside>
        </div>
      )}
    </>
  );
  const categoryLandingSubcategories = subcategoryItems.map((subcategory) => {
    const product = allProducts.find((item) => subcategory.productIds?.includes(item.id) && item.image);
    return {
      name: subcategory.name,
      slug: subcategory.slug,
      image: subcategory.image || product?.image || null,
    };
  });

  const isLeafListing = activeSubcategory
    ? !activeSubcategory.subcategories?.length
    : !category.subcategories?.length;

  if (loading && catalogCategories.length === 0) {
    return <div className="shop-container" role="status">Loading categories…</div>;
  }

  if (isLeafListing) {
    return (
      <LeafCategoryListing
        category={category}
        activeSubcategory={activeSubcategory}
        parentSubcategory={parentSubcategory}
        allProducts={allProducts}
        categories={catalogCategories}
        brandFor={brandFor}
      />
    );
  }

  if (!activeSubcategory) {
    return (
      <>
        <CategoryLanding
          categoryName={category.name}
          description={category.description}
          subCategories={categoryLandingSubcategories}
          breadcrumb={[
            { name: "Home", href: "/landing-page-two" },
            { name: "Shop", href: "/landing-page-two" },
            { name: category.name },
          ]}
        />
        <div className="shop-container shop-category-page shop-category-landing-products">
          {categoryProductListing}
        </div>
      </>
    );
  }

  return (
    <div className="shop-container shop-category-page">
      <Breadcrumbs items={breadcrumbItems} />
      <section className="shop-category-summary">
        <header className="shop-category-intro">
          <span className="shop-eyebrow">SHOP BY CATEGORY</span>
          <h1 className="robu-cat-title">{pageTitle}</h1>
          {/<\/?[a-z][\s\S]*>/i.test(String(pageDescription || ""))
          ? <div className="robu-cat-description rich-html-content" dangerouslySetInnerHTML={{ __html: pageDescription }} />
          : <p className="robu-cat-description">{pageDescription}</p>}
        </header>

        {subcategoryItems.length > 0 && (
          <nav className="robu-subcat-pills" aria-label={`${subcategoryScope.name} subcategories`}>
            <Link
              href={`/category/${subcategoryScope.slug}`}
              className={`robu-subcat-pill${!activeSubcategory ? " is-active" : ""}`}
            >
              All {subcategoryScope.name}
            </Link>
            {subcategoryItems.map((sub) => {
              const count = sub.productIds?.length || 0;
              const isActive = activeSubcategory?.slug === sub.slug;
              return (
                <Link
                  key={sub.slug}
                  href={`/category/${sub.slug}`}
                  className={`robu-subcat-pill${isActive ? " is-active" : ""}`}
                >
                  <span>{sub.name}</span>
                  {count > 0 && <b>{count}</b>}
                </Link>
              );
            })}
          </nav>
        )}

        {nestedSubcategories.length > 0 && (
          <nav className="robu-subcat-pills robu-subcat-pills--nested" aria-label={`${activeSubcategory.name} subcategories`}>
            <Link
              href={`/category/${activeSubcategory.slug}`}
              className={`robu-subcat-pill${!parentSubcategory ? " is-active" : ""}`}
            >
              All {activeSubcategory.name}
            </Link>
            {nestedSubcategories.map((sub) => (
              <Link
                key={sub.slug}
                href={`/category/${sub.slug}`}
                className={`robu-subcat-pill${activeSubcategory?.slug === sub.slug ? " is-active" : ""}`}
              >
                <span>{sub.name}</span>
                {sub.productIds?.length > 0 && <b>{sub.productIds.length}</b>}
              </Link>
            ))}
          </nav>
        )}

        {departmentGuide}
      </section>
      {categoryProductListing}
    </div>
  );
}

function ProductPage({ slug }) {
  const { products: allProducts, loading, isFallback } = useStorefrontData();
  const router = useRouter();
  const product = allProducts.find((item) => item.id === slug);
  const { addToCart, getCartQuantity, showToast, toggleWishlist, wishlist } = useShopStore();
  const [activeImage, setActiveImage] = useState(0);
  const [recent, setRecent] = useState([]);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("description");
  const [selectedVariantIndex, setSelectedVariantIndex] = useState(0);
  const [selectedKitOptionId, setSelectedKitOptionId] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [descExpanded, setDescExpanded] = useState(false);
  const [pincode, setPincode] = useState("");
  const [pincodeMessage, setPincodeMessage] = useState("");
  const [shareMessage, setShareMessage] = useState("");
  const [views, setViews] = useState(0);
  const [imageLoading, setImageLoading] = useState(true);
  const [imageFailed, setImageFailed] = useState(false);
  const galleryColumnRef = useRef(null);
  const touchStartX = useRef(null);
  const viewRequestStarted = useRef("");
  const projectKitOptions = product?.type === "project" ? getProjectKitOptions(product) : [];
  const selectedKitOption = projectKitOptions.find((option) => String(option.id || option._id || "standard") === selectedKitOptionId)
    || projectKitOptions.find((option) => option.isDefault && option.enabled)
    || projectKitOptions.find((option) => option.enabled)
    || projectKitOptions[0]
    || null;
  const selectedKitProduct = selectedKitOption ? {
    ...product,
    price: selectedKitOption.price,
    oldPrice: selectedKitOption.mrp ?? undefined,
    mrp: selectedKitOption.mrp ?? undefined,
    stock: selectedKitOption.stock ?? null,
    inStock: selectedKitOption.enabled !== false && (selectedKitOption.stock === null || selectedKitOption.stock > 0),
    sku: selectedKitOption.sku || "",
    included: selectedKitOption.includes || [],
    selectedKitOption: { ...selectedKitOption, id: String(selectedKitOption.id || selectedKitOption._id || "standard") },
  } : product;
  const selectedKitId = selectedKitProduct?.selectedKitOption?.id || "";
  const cartQuantity = getCartQuantity(product?.id || "", selectedKitId);
  const stockLimit = getProductStockLimit(selectedKitProduct);
  const gallery = product
    ? [...new Set([product.image, ...(Array.isArray(product.images) ? product.images : [])].filter(Boolean))]
    : [];
  const inventory = Number.isFinite(selectedKitProduct?.stock) ? selectedKitProduct.stock : selectedKitProduct?.inventory;
  const hasStockData = Boolean(product && (
    Number.isFinite(selectedKitProduct.stock)
    || Number.isFinite(selectedKitProduct.inventory)
    || typeof selectedKitProduct.available === "boolean"
    || typeof selectedKitProduct.inStock === "boolean"
    || typeof selectedKitProduct.availability === "string"
  ));
  const baseUnavailable = product && (
    selectedKitProduct.available === false
    || selectedKitProduct.inStock === false
    || stockLimit === 0
    || inventory === 0
    || selectedKitProduct.availability === "out_of_stock"
    || Boolean(selectedKitOption && selectedKitOption.enabled === false)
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
    if (product?.type !== "project") return;
    const defaultOption = getDefaultProjectKitOption(product);
    setSelectedKitOptionId(String(defaultOption?.id || defaultOption?._id || "standard"));
  }, [product?.id]);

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
    if (!product) return;
    setViews(Number(product.views) || 0);
    if (loading || isFallback || product.type === "project" || viewRequestStarted.current === product.id) return;
    viewRequestStarted.current = product.id;
    fetch(`/api/products/${encodeURIComponent(product.slug || product.id)}/views`, { method: "POST" })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Could not record product view.");
        if (typeof result.views === "number") setViews(result.views);
      })
      .catch((error) => console.error("Could not record product view.", error));
  }, [product?.id, loading, isFallback]);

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

  if (!product && loading) return <div className="shop-container shop-product-not-found" role="status">Loading product…</div>;
  if (!product) return <div className="shop-container shop-product-not-found"><Breadcrumbs items={[{ label: "Shop", href: "/landing-page-two" }, { label: "Product" }]} /><EmptyState icon="⌕" title="That product isn’t here" text="Explore the shop to find something for your next project." action="Explore products" href="/landing-page-two" /></div>;

  const saved = wishlist.some((item) => item.id === product.id);
  const savings = selectedKitProduct.oldPrice ? selectedKitProduct.oldPrice - selectedKitProduct.price : null;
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
  const specifications = parseSpecifications(product.specifications).map(cleanSpecificationItem);
  const manufacturer = typeof product.manufacturer === "string"
    ? product.manufacturer.trim()
    : product.brand !== undefined
      ? String(product.brand || "").trim()
      : brandFor(product);
  const specificationRows = specifications.filter((row) => row.label && row.value);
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
    addToCart(selectedKitProduct, quantity);
    window.setTimeout(() => router.push("/cart"), 50);
  };
  const increasePurchaseQuantity = () => {
    const available = stockLimit === null ? Infinity : Math.max(0, stockLimit - cartQuantity);
    const remaining = Math.max(0, available - quantity);
    if (remaining === 0) {
      showToast(`Only ${remaining} left.`);
      return;
    }
    setQuantity((value) => Math.min(value + 1, available));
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
  const hasDescription = Boolean((product.description && String(product.description).trim()) || features.length > 0);
  const hasSpecs = specifications.length > 0;
  const hasWarranty = Boolean(product.warranty || product.warrantyDetails);
  const hasAttachments = attachments.length > 0;
  const availableTabs = [
    ...(hasDescription || hasSpecs ? [["description", "Description"]] : []),
    ...(hasWarranty ? [["warranty", "Warranty"]] : []),
    ["reviews", "Reviews"],
    ["qa", "Q&A"],
    ...(hasAttachments ? [["attachments", "Attachments"]] : []),
  ];
  const effectiveTab = availableTabs.some(([id]) => id === activeTab) ? activeTab : (availableTabs[0]?.[0] || "reviews");

  const hasLongDescription = Boolean(product.shortDescription && String(product.description || "").replace(/<[^>]*>/g, " ").trim().length > 420);

  const tabContent = effectiveTab === "description"
    ? <div className="shop-product-description-copy">
      {product.description && String(product.description).trim() && (
        <div className={`shop-product-desc-wrap${hasLongDescription && !descExpanded ? " is-collapsed" : ""}`}>
          {/<\/?[a-z][\s\S]*>/i.test(String(product.description))
            ? <div className="rich-html-content" dangerouslySetInnerHTML={{ __html: product.description }} />
            : <div className="rich-html-content">{renderPlainDescription(product.description, specifications)}</div>}
        </div>
      )}
      {hasLongDescription && (
        <button type="button" className="shop-read-more-btn" onClick={() => setDescExpanded((v) => !v)}>
          {descExpanded ? "Show less" : "Read more"}
        </button>
      )}
      {features.length > 0 && <>
        <h3>Key features</h3>
        <ul>{features.map((feature, index) => <li key={`${feature}-${index}`}>{typeof feature === "string" ? feature : feature.name || feature.label}</li>)}</ul>
      </>}
      {hasSpecs && <section className="shop-product-description-specifications">
        <h3>Specifications</h3>
        {specifications.every((row) => row.label && row.value)
          ? <div className="shop-product-specifications">{specifications.map((row, index) => <div className="shop-product-specifications__row" key={`${row.label}-${index}`} data-alternate={index % 2 === 1}><span>{row.label}</span><strong>{row.value}</strong></div>)}</div>
          : <ul>{specifications.map((row, index) => <li key={`${row.text}-${index}`}>{row.text}</li>)}</ul>}
      </section>}
    </div>
    : effectiveTab === "warranty"
        ? <div className="shop-product-warranty-copy"><strong>{product.warranty || "Warranty information"}</strong><p>{product.warrantyDetails || "Warranty coverage and terms will be confirmed with your order. Contact Mitra Shop support for assistance."}</p></div>
        : effectiveTab === "reviews"
          ? reviewTabContent
          : effectiveTab === "qa"
            ? Array.isArray(product.questions) && product.questions.length > 0
              ? <div className="shop-product-qa-list">{product.questions.map((item, index) => <article key={item.id || index}><strong>Q: {item.question || item.q}</strong><p>{item.answer || item.a || "Answer pending."}</p></article>)}</div>
              : <p className="shop-product-empty-copy">No questions have been asked about this product yet.</p>
            : <ul className="shop-product-attachments">{attachments.map((attachment, index) => {
              const name = typeof attachment === "string" ? attachment : attachment.name || attachment.label || `Attachment ${index + 1}`;
              const href = typeof attachment === "object" ? attachment.url || attachment.href : null;
              return <li key={`${name}-${index}`}>{href ? <a href={href} target="_blank" rel="noreferrer">{name}</a> : name}</li>;
            })}</ul>;

  return (
    <div className="shop-container shop-product-page">
      <Breadcrumbs items={[
        { label: prodCategory.name, href: `/category/${prodCategory.slug}` },
        ...(prodCategory.subcategorySlug ? [{ label: prodCategory.subcategoryName, href: `/category/${prodCategory.subcategorySlug}` }] : []),
        { label: (product.shortName && product.shortName.trim()) || product.name },
      ]} />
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
                : <div className="shop-gallery__unavailable" role="img" aria-label={`${product.name} placeholder image`}>
                  <svg viewBox="0 0 80 80" width="56" height="56" fill="none" stroke="#9f8fc0" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="10" y="14" width="60" height="52" rx="8" />
                    <circle cx="28" cy="31" r="5" />
                    <path d="m14 56 16-16 11 11 11-13 14 18" />
                  </svg>
                  <span>No image available</span>
                </div>}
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
              {manufacturer ? <span className="shop-product-brand">{manufacturer}</span> : <span />}
              <span className={`shop-product-stock${unavailable ? " is-unavailable" : !hasStockData ? " is-unknown" : ""}`}><i />{stockLabel}</span>
            </div>
            <h1 className="shop-product-title" title={product.name}>{(product.shortName && product.shortName.trim()) || product.name}</h1>
            {product.type !== "project" && <div className="shop-product-counts"><small>{views.toLocaleString("en-IN")} views</small>{cartQuantity > 0 && <small>In cart: {cartQuantity}</small>}</div>}
            <div className="shop-product-rating"><span aria-label={`${rating} out of 5 stars`}>{"★".repeat(ratingStars)}{"☆".repeat(5 - ratingStars)}</span><strong>{rating ? rating.toFixed(1) : "—"}</strong><a href="#product-information-panel" onClick={() => setActiveTab("reviews")}>{reviewCount} reviews</a>{selectedKitProduct.sku ? <small>SKU: {selectedKitProduct.sku}</small> : null}</div>
            <div className="shop-product-price-card">
              <div className="shop-product-price-card__main">
                <strong>{money(selectedKitProduct.price)}</strong>
                {selectedKitProduct.oldPrice && <del>{money(selectedKitProduct.oldPrice)}</del>}
                {savings > 0 && <span>Save {money(savings)}</span>}
              </div>
              <small>Inclusive of all taxes</small>
            </div>
            {product.type === "project" && <section className="shop-kit-options" aria-labelledby="shop-kit-options-heading">
              <div className="shop-kit-options__heading"><h2 id="shop-kit-options-heading">Choose your kit</h2><small>Select one option</small></div>
              <div className="shop-kit-options__cards">
                {projectKitOptions.map((option, index) => {
                  const optionId = String(option.id || option._id || "standard");
                  const optionStock = option.stock ?? null;
                  const outOfStock = optionStock === 0;
                  const optionDisabled = option.enabled === false || outOfStock;
                  const discount = option.mrp > option.price ? Math.round((1 - option.price / option.mrp) * 100) : null;
                  const stockText = outOfStock ? "Out of stock"
                    : option.enabled === false ? "Unavailable"
                      : optionStock !== null && optionStock <= 5 ? `Only ${optionStock} left`
                        : "In stock";
                  return <label className={`shop-kit-option${selectedKitOption?.id === option.id || selectedKitId === optionId ? " is-selected" : ""}${optionDisabled ? " is-unavailable" : ""}`} key={optionId}>
                    <input type="radio" name="project-kit-option" value={optionId} checked={selectedKitId === optionId} disabled={optionDisabled} onChange={() => { setSelectedKitOptionId(optionId); setQuantity(1); }} />
                    <span className="shop-kit-option__content">
                      <span className="shop-kit-option__top"><strong>{option.name || `Option ${index + 1}`}</strong>{option.recommended && <em>Recommended</em>}</span>
                      <span className="shop-kit-option__price"><strong>{money(option.price)}</strong>{option.mrp > option.price && <del>{money(option.mrp)}</del>}{discount && <small>{discount}% off</small>}</span>
                      {option.description && <span className="shop-kit-option__description">{option.description}</span>}
                      <span className={`shop-kit-option__stock${outOfStock || option.enabled === false ? " is-unavailable" : ""}`}>{stockText}</span>
                    </span>
                  </label>;
                })}
              </div>
              {selectedKitOption?.includes?.length > 0 && <div className="shop-kit-includes"><strong>Includes</strong><ul>{selectedKitOption.includes.map((item, index) => <li key={`${item}-${index}`}>{item}</li>)}</ul></div>}
            </section>}
          </section>

          {variants.length > 0 && <div className="shop-product-variant-block">
            <span className="shop-product-field-label">Model / variant</span>
            <div className="shop-product-variant-pills">{variants.map((variant, index) => {
              const name = typeof variant === "string" ? variant : variant.name || `Option ${index + 1}`;
              const isUnavailable = typeof variant === "object" && variant !== null && (variant.available === false || variant.inStock === false || Number(variant.stock) === 0);
              return <button key={name} type="button" className={`${selectedVariantIndex === index ? "is-selected" : ""}${isUnavailable ? " is-unavailable" : ""}`} disabled={isUnavailable} aria-pressed={selectedVariantIndex === index} onClick={() => setSelectedVariantIndex(index)}>{name}</button>;
            })}</div>
          </div>}

          {(manufacturer || product.category || (Array.isArray(product.tags) && product.tags.length > 0)) && (
            <div className="shop-product-meta">
              {manufacturer && <span><strong>Brand</strong>{manufacturer}</span>}
              {product.category && <span><strong>Category</strong>{product.category}</span>}
              {Array.isArray(product.tags) && product.tags.length > 0 && <span><strong>Tags</strong>{product.tags.join(", ")}</span>}
            </div>
          )}
          {specificationRows.length > 0 && <div className="shop-product-spec-preview">
            {specificationRows.slice(0, 3).map((row, index) => <span key={`${row.label}-${index}`}><strong>{row.label}</strong>{row.value}</span>)}
          </div>}
          {unavailable && <p className="shop-unavailable-note">This item cannot be added to your cart right now.</p>}

          <div className="shop-product-purchase-row">
            <div className="shop-product-quantity" aria-label="Quantity selector">
              <button type="button" aria-label="Decrease quantity" disabled={quantity <= 1} onClick={() => setQuantity((value) => Math.max(1, value - 1))}>−</button>
              <span aria-live="polite">{quantity}</span>
              <button type="button" aria-label="Increase quantity" onClick={increasePurchaseQuantity}>+</button>
            </div>
            <button className="shop-product-outline-action" type="button" aria-pressed={saved} onClick={() => toggleWishlist(product)}>{saved ? "♥ Saved" : "♡ Wishlist"}</button>
          </div>
          <div className="shop-product-cta-row">
            <button className="shop-product-add-button" type="button" disabled={unavailable} onClick={() => addToCart(selectedKitProduct, quantity)}>Add to Cart</button>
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
          {availableTabs.map(([id, label]) => <button key={id} id={`product-tab-${id}`} className={effectiveTab === id ? "is-active" : ""} type="button" role="tab" aria-selected={effectiveTab === id} aria-controls="product-information-panel" onClick={() => setActiveTab(id)}>{label}</button>)}
        </div>
        <div className="shop-product-information-panel" id="product-information-panel" role="tabpanel" aria-labelledby={`product-tab-${effectiveTab}`}>{tabContent}</div>
      </section>

      <section className="shop-product-recommendations">
        <p>SIMILAR RECOMMENDATIONS</p>
        <h2>You might also like</h2>
        {recommendations.length > 0
          ? <div className="shop-recommendation-grid">{recommendations.map((item) => <CompactProductCard key={item.id} product={item} />)}</div>
          : <p className="shop-product-empty-copy">Related products are not available yet.</p>}
      </section>

      <div className="shop-product-mobile-actions">
        <button className="shop-product-add-button" type="button" disabled={unavailable} onClick={() => addToCart(selectedKitProduct, quantity)}>Add to Cart</button>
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
  const { categories } = useStorefrontData();
  if (type === "product") return <PageFrame><ProductPage key={slug} slug={slug} /></PageFrame>;
  const isCategoryPage = type !== "cart" && type !== "wishlist";
  const categoryMatch = type === "category"
    ? findCatalogCategoryMatch(categories, slug) || findCategoryBySlug(slug)
    : null;
  const categoryLanding = type === "category" && !categoryMatch?.subcategory;
  return <PageFrame categoryPage={isCategoryPage} categoryLanding={categoryLanding}>{type === "cart" ? <CartPage /> : type === "wishlist" ? <WishlistPage /> : <CategoryPage key={slug} slug={slug} />}</PageFrame>;
}
