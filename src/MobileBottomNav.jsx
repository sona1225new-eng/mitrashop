"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useShopStore } from "./ShopStore.jsx";
import { useAuth } from "./AuthStore.jsx";

function BottomNavIcon({ name }) {
  const paths = {
    home: (
      <>
        <path d="M3 10.5 12 3l9 7.5" />
        <path d="M5 9.5V20a1 1 0 0 0 1 1h4.5v-6h3v6H18a1 1 0 0 0 1-1V9.5" />
      </>
    ),
    categories: (
      <>
        <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
        <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
        <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
        <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
      </>
    ),
    cart: (
      <>
        <path d="M3 4h2l2.2 11.1a2 2 0 0 0 2 1.6h8.9a2 2 0 0 0 1.9-1.4L22 8H6" />
        <circle cx="10" cy="20" r="1" />
        <circle cx="18" cy="20" r="1" />
      </>
    ),
    wishlist: (
      <path d="M20.2 8.8c0 4.5-8.2 10-8.2 10s-8.2-5.5-8.2-10a4.2 4.2 0 0 1 8.2-1.3 4.2 4.2 0 0 1 8.2 1.3Z" />
    ),
    account: (
      <>
        <circle cx="12" cy="8" r="3.5" />
        <path d="M5 21a7 7 0 0 1 14 0" />
      </>
    ),
  };

  return (
    <svg
      className="mobile-bottom-nav__icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}

export default function MobileBottomNav() {
  const pathname = usePathname();
  const { cartCount } = useShopStore();
  const { isAuthenticated } = useAuth();

  const hideBottomBar =
    !pathname ||
    pathname.startsWith("/admin") ||
    pathname === "/login" ||
    pathname === "/signup" ||
    pathname === "/checkout";

  if (hideBottomBar) return null;

  const isHome = pathname === "/" || pathname === "/landing-page-two";
  const isCategories = pathname.startsWith("/category");
  const isCart = pathname === "/cart" || pathname.startsWith("/cart/");
  const isWishlist = pathname === "/wishlist" || pathname.startsWith("/wishlist/");
  const isAccount = pathname === "/account" || pathname.startsWith("/account/");

  const openCategories = () => {
    window.dispatchEvent(new CustomEvent("mitra-open-categories"));
  };

  return (
    <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
      <Link
        href="/"
        className={`mobile-bottom-nav__item${isHome ? " is-active" : ""}`}
        aria-current={isHome ? "page" : undefined}
      >
        <BottomNavIcon name="home" />
        <span>Home</span>
      </Link>

      <button
        type="button"
        className={`mobile-bottom-nav__item${isCategories ? " is-active" : ""}`}
        onClick={openCategories}
      >
        <BottomNavIcon name="categories" />
        <span>Categories</span>
      </button>

      <Link
        href="/cart"
        className={`mobile-bottom-nav__item${isCart ? " is-active" : ""}`}
        aria-current={isCart ? "page" : undefined}
      >
        <span className="mobile-bottom-nav__icon-wrap">
          <BottomNavIcon name="cart" />
          {cartCount > 0 && (
            <span className="mobile-bottom-nav__badge">
              {cartCount > 99 ? "99+" : cartCount}
            </span>
          )}
        </span>
        <span>Cart</span>
      </Link>

      <Link
        href="/wishlist"
        className={`mobile-bottom-nav__item${isWishlist ? " is-active" : ""}`}
        aria-current={isWishlist ? "page" : undefined}
      >
        <BottomNavIcon name="wishlist" />
        <span>Wishlist</span>
      </Link>

      <Link
        href={isAuthenticated ? "/account" : "/login"}
        className={`mobile-bottom-nav__item${isAccount ? " is-active" : ""}`}
        aria-current={isAccount ? "page" : undefined}
      >
        <BottomNavIcon name="account" />
        <span>Account</span>
      </Link>
    </nav>
  );
}
