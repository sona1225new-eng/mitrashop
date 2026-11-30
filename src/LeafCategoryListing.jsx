"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import ListingProductCard from "./ListingProductCard.jsx";
import { pdfCategories } from "./categoriesData.js";

export default function LeafCategoryListing({
  category,
  activeSubcategory,
  parentSubcategory,
  allProducts,
  brandFor,
}) {
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [brand, setBrand] = useState("all");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [ratingFloor, setRatingFloor] = useState(0);
  const [sort, setSort] = useState("popular");
  const [filterOpen, setFilterOpen] = useState(false);
  const [departmentsExpanded, setDepartmentsExpanded] = useState(false);
  const [visibleCount, setVisibleCount] = useState(12);

  const pageCategory = activeSubcategory || category;
  const siblingCategories = parentSubcategory?.subcategories || category.subcategories || [];
  const baseProducts = useMemo(() => {
    const seen = new Set();
    return (pageCategory.productIds || [])
      .map((id) => allProducts.find((product) => product.id === id))
      .filter((product) => {
        if (!product || seen.has(product.id)) return false;
        seen.add(product.id);
        return true;
      });
  }, [allProducts, pageCategory]);

  const hasActiveFilters = Boolean(
    minPrice || maxPrice || brand !== "all" || ratingFloor || inStockOnly,
  );

  const filteredProducts = useMemo(() => {
    const result = baseProducts.filter((product) =>
      (!minPrice || product.price >= Number(minPrice)) &&
      (!maxPrice || product.price <= Number(maxPrice)) &&
      (brand === "all" || brandFor(product) === brand) &&
      (!ratingFloor || Number(product.rating) >= ratingFloor) &&
      (!inStockOnly || product.inStock !== false)
    );
    return result;
  }, [baseProducts, minPrice, maxPrice, brand, ratingFloor, inStockOnly, brandFor]);

  const productsToShow = useMemo(() => {
    const results = filteredProducts.map((product) => ({ product, alsoIn: null }));
    if (!hasActiveFilters) {
      const seen = new Set(baseProducts.map((product) => product.id));
      const siblingProducts = [];
      siblingCategories.forEach((sibling) => {
        if (sibling.slug === pageCategory.slug) return;
        (sibling.productIds || []).forEach((id) => {
          if (seen.has(id)) return;
          const product = allProducts.find((item) => item.id === id);
          if (!product) return;
          seen.add(id);
          siblingProducts.push({ product, alsoIn: `Also in ${parentSubcategory?.name || category.name}` });
        });
      });
      siblingProducts.sort((a, b) => (b.product.reviews || 0) - (a.product.reviews || 0));
      results.push(...siblingProducts);
    }

    if (sort === "low") results.sort((a, b) => a.product.price - b.product.price);
    if (sort === "high") results.sort((a, b) => b.product.price - a.product.price);
    if (sort === "rating") results.sort((a, b) => Number(b.product.rating) - Number(a.product.rating));
    if (sort === "new") results.sort((a, b) => Number(Boolean(b.product.isNew)) - Number(Boolean(a.product.isNew)));
    if (sort === "popular") results.sort((a, b) => (b.product.reviews || 0) - (a.product.reviews || 0));
    return results;
  }, [filteredProducts, hasActiveFilters, baseProducts, siblingCategories, pageCategory, allProducts, parentSubcategory, category, sort]);

  const resetFilters = () => {
    setMinPrice("");
    setMaxPrice("");
    setBrand("all");
    setRatingFloor(0);
    setInStockOnly(false);
  };

  const filterBrands = [...new Set(baseProducts.map(brandFor))];
  const parentName = parentSubcategory?.name || category.name;
  const description = activeSubcategory
    ? `Explore our verified selection of ${activeSubcategory.name} in the ${parentName} catalog.`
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
          <label><span>Min</span><input type="number" min="0" placeholder="₹0" value={minPrice} onChange={(event) => setMinPrice(event.target.value)} /></label>
          <i>—</i>
          <label><span>Max</span><input type="number" min="0" placeholder="No limit" value={maxPrice} onChange={(event) => setMaxPrice(event.target.value)} /></label>
        </div>
      </fieldset>
      {filterBrands.length > 0 && (
        <fieldset>
          <legend>Brand</legend>
          <select value={brand} onChange={(event) => setBrand(event.target.value)}>
            <option value="all">All brands</option>
            {filterBrands.map((item) => <option key={item}>{item}</option>)}
          </select>
        </fieldset>
      )}
      <fieldset>
        <legend>Availability</legend>
        <label className="shop-checkbox"><input type="checkbox" checked={inStockOnly} onChange={(event) => setInStockOnly(event.target.checked)} /> In stock only</label>
      </fieldset>
      <fieldset className="shop-rating-fieldset">
        <legend>Customer rating</legend>
        {[4, 3, 2].map((value) => (
          <label className={`shop-rating-filter${ratingFloor === value ? " is-selected" : ""}`} key={value}>
            <input type="radio" name={`rating-${pageCategory.slug}`} aria-label={`${value} stars & up`} checked={ratingFloor === value} onChange={() => setRatingFloor(value)} />
            <span className="shop-rating-stars" aria-hidden="true">
              <span className="shop-rating-stars-filled">{"★".repeat(value)}</span>
              <span className="shop-rating-stars-empty">{"☆".repeat(5 - value)}</span>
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
            {(departmentsExpanded ? pdfCategories : pdfCategories.slice(0, 5)).map((item) => (
              <Link className={`shop-category-filter ${item.slug === category.slug ? "is-current" : ""}`} href={`/category/${item.slug}`} key={item.slug}>
                <span>{item.name}</span>
                <span className="shop-cat-filter-count">{item.productIds?.length || 0} ›</span>
              </Link>
            ))}
          </div>
          {pdfCategories.length > 5 && (
            <button className="shop-departments-toggle" type="button" aria-expanded={departmentsExpanded} onClick={() => setDepartmentsExpanded((expanded) => !expanded)}>
              {departmentsExpanded ? "Show fewer" : "Show more"}
            </button>
          )}
        </fieldset>
      )}
    </div>
  );

  const breadcrumbParent = parentSubcategory || category;
  const count = productsToShow.length;

  return (
    <div className="shop-container shop-category-page shop-leaf-listing">
      <nav className="shop-leaf-listing__breadcrumb" aria-label="Breadcrumb">
        <Link href="/landing-page-two">Home</Link><span aria-hidden="true">→</span>
        <Link href="/landing-page-two">Shop</Link><span aria-hidden="true">→</span>
        {pageCategory.slug !== category.slug && (
          <><Link href={`/category/${breadcrumbParent.slug}`}>{breadcrumbParent.name}</Link><span aria-hidden="true">→</span></>
        )}
        <span aria-current="page">{pageCategory.name}</span>
      </nav>

      <header className="shop-leaf-listing__intro">
        <h1>{pageCategory.name}</h1>
        <p>{description}</p>
      </header>

      {siblingCategories.length > 0 && (
        <nav className="shop-leaf-listing__pills" aria-label={`${parentName} subcategories`}>
          {siblingCategories.map((sibling) => (
            <Link
              key={sibling.slug}
              href={`/category/${sibling.slug}`}
              className={`shop-leaf-listing__pill${sibling.slug === pageCategory.slug ? " is-current" : ""}`}
              aria-current={sibling.slug === pageCategory.slug ? "page" : undefined}
            >
              {sibling.name}
            </Link>
          ))}
        </nav>
      )}

      <div className="shop-leaf-listing__toolbar">
        <span><strong>{count}</strong> {count === 1 ? "product" : "products"}</span>
        <div>
          <button className="shop-leaf-listing__filter-toggle" type="button" onClick={() => setFilterOpen(true)}>Filters</button>
          <label>Sort
            <select value={sort} onChange={(event) => setSort(event.target.value)}>
              <option value="popular">Popularity</option>
              <option value="low">Price: Low to High</option>
              <option value="high">Price: High to Low</option>
              <option value="new">Newest Arrivals</option>
              <option value="rating">Customer Rating</option>
            </select>
          </label>
        </div>
      </div>

      <div className="shop-leaf-listing__layout">
        <aside className="shop-leaf-listing__sidebar">{filters}</aside>
        <section className="shop-leaf-listing__results" aria-label={`${pageCategory.name} products`}>
          {count > 0 ? (
            <>
              <div className="shop-leaf-listing__grid">
                {productsToShow.slice(0, visibleCount).map(({ product, alsoIn }) => (
                  <ListingProductCard key={product.id} product={product} alsoIn={alsoIn} />
                ))}
              </div>
              {productsToShow.length > visibleCount && (
                <button className="shop-leaf-listing__load-more" type="button" onClick={() => setVisibleCount((value) => value + 12)}>
                  Load more products
                </button>
              )}
            </>
          ) : (
            <div className="shop-leaf-listing__empty">
              <h2>{hasActiveFilters ? "No products match your filters" : "No products listed yet"}</h2>
              <p>{hasActiveFilters ? "Adjust your filters to see products in this category." : `We’re preparing ${pageCategory.name} products for the Mitra Shop catalog.`}</p>
              {hasActiveFilters && <button type="button" onClick={resetFilters}>Clear filters</button>}
            </div>
          )}
        </section>
      </div>

      {filterOpen && (
        <div className="shop-drawer-backdrop" onClick={() => setFilterOpen(false)}>
          <aside className="shop-filter-drawer" role="dialog" aria-modal="true" aria-label="Product filters" onClick={(event) => event.stopPropagation()}>
            <button className="shop-drawer-close" type="button" onClick={() => setFilterOpen(false)} aria-label="Close filters">×</button>
            {filters}
            <button className="shop-button shop-button--primary shop-apply-filters" type="button" onClick={() => setFilterOpen(false)}>Show {filteredProducts.length} products</button>
          </aside>
        </div>
      )}
    </div>
  );
}
