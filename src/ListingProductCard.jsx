"use client";

import Link from "next/link";
import { useState } from "react";
import { useShopStore } from "./ShopStore.jsx";
import { getProductStockLimit } from "./lib/cartStock.js";
import { productImageUrl } from "./StorefrontData.jsx";

const imageUrl = (image) => productImageUrl(image, 720, 85);
const money = (amount) => `₹${amount.toLocaleString("en-IN")}`;

export default function ListingProductCard({ product, alsoIn }) {
  const { addToCart, getCartQuantity, toggleWishlist, wishlist } = useShopStore();
  const [imageUnavailable, setImageUnavailable] = useState(!product.image);
  const saved = wishlist.some((item) => item.id === product.id);
  const cartQuantity = getCartQuantity(product.id);
  const discount = product.oldPrice
    ? Math.round((1 - product.price / product.oldPrice) * 100)
    : null;
  const savings = product.oldPrice ? product.oldPrice - product.price : null;
  const rating = Number(product.rating) || 0;
  const inStock = getProductStockLimit(product) !== 0;

  const handleButtonClick = (event, action) => {
    event.preventDefault();
    event.stopPropagation();
    action();
  };

  const displayName = (product.shortName && product.shortName.trim()) || product.name;
  const shortDesc = product.shortDescription || "";

  return (
    <Link
      className="listing-product-card"
      href={`/product/${product.id}`}
      aria-label={`View ${product.name}`}
      title={product.name}
    >
      <span className="listing-product-card__media">
        {imageUnavailable ? (
          <span className="listing-product-card__placeholder" role="img" aria-label={`${product.name} image unavailable`}>
            Image unavailable
          </span>
        ) : (
          <img
            src={imageUrl(product.image)}
            alt={product.name}
            loading="lazy"
            onError={() => setImageUnavailable(true)}
          />
        )}
        {alsoIn && <span className="listing-product-card__also-in">{alsoIn}</span>}
        {discount !== null && <span className="listing-product-card__discount">-{discount}%</span>}
        <span className={`listing-product-card__stock${inStock ? "" : " is-out-of-stock"}`}>
          {inStock ? "In stock" : "Out of stock"}
        </span>
        <button
          className={`listing-product-card__heart${saved ? " is-saved" : ""}`}
          type="button"
          aria-label={`${saved ? "Remove" : "Add"} ${product.name} ${saved ? "from" : "to"} wishlist`}
          aria-pressed={saved}
          onClick={(event) => handleButtonClick(event, () => toggleWishlist(product))}
        >
          {saved ? "♥" : "♡"}
        </button>
      </span>
      <span className="listing-product-card__body">
        <span className="listing-product-card__category">{product.category}</span>
        <span className="listing-product-card__title" title={product.name}>{displayName}</span>
        {shortDesc && <span className="listing-product-card__desc">{shortDesc}</span>}
        <span className="listing-product-card__rating" aria-label={`${rating} out of 5 stars, ${product.reviews || 0} reviews`}>
          <span aria-hidden="true">★</span> {rating || "—"} ({product.reviews || 0})
        </span>
        <span className="listing-product-card__price">
          <strong>{money(product.price)}</strong>
          {product.oldPrice && <del>{money(product.oldPrice)}</del>}
          {savings > 0 && <small>Save {money(savings)}</small>}
        </span>
        {cartQuantity > 0 && <small className="shop-in-cart-indicator">In cart: {cartQuantity}</small>}
        <button
          className="listing-product-card__add"
          type="button"
          disabled={!inStock}
          onClick={(event) => handleButtonClick(event, () => addToCart(product))}
        >
          Add to Cart
        </button>
      </span>
    </Link>
  );
}
