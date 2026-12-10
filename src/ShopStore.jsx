"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { addCartProduct, getCartQuantity, normalizeCart, setCartItemQuantity } from "./lib/cartStock.js";

const ShopStoreContext = createContext(null);
const CART_KEY = "mitra-shop-cart";
const WISHLIST_KEY = "mitra-shop-wishlist";

function readStoredItems(key) {
  try {
    const stored = window.localStorage.getItem(key);
    return stored ? JSON.parse(stored) : [];
  } catch (error) {
    console.error(`Could not read ${key} from local storage.`, error);
    return [];
  }
}

function normalizeWishlist(items) {
  if (!Array.isArray(items)) return [];
  return items.filter((product, index) => product?.id && items.findIndex((item) => item?.id === product.id) === index);
}

export function ShopStoreProvider({ children }) {
  const [cart, setCart] = useState([]);
  const [wishlist, setWishlist] = useState([]);
  const [hydrated, setHydrated] = useState(false);
  const [toast, setToast] = useState("");
  const cartRef = useRef([]);
  const updateCart = useCallback((items) => {
    cartRef.current = items;
    setCart(items);
  }, []);

  useEffect(() => {
    const storedCart = readStoredItems(CART_KEY);
    const storedWishlist = readStoredItems(WISHLIST_KEY);
    updateCart(normalizeCart(storedCart));
    setWishlist(normalizeWishlist(storedWishlist));
    setHydrated(true);
  }, [updateCart]);

  useEffect(() => {
    const syncStoredItems = (event) => {
      if (event.key === CART_KEY) {
        updateCart(normalizeCart(readStoredItems(CART_KEY)));
      }
      if (event.key === WISHLIST_KEY) {
        setWishlist(normalizeWishlist(readStoredItems(WISHLIST_KEY)));
      }
    };
    window.addEventListener("storage", syncStoredItems);
    return () => window.removeEventListener("storage", syncStoredItems);
  }, [updateCart]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(CART_KEY, JSON.stringify(cart));
      window.localStorage.setItem(WISHLIST_KEY, JSON.stringify(wishlist));
    } catch (error) {
      console.error("Could not save your cart and wishlist.", error);
      setToast("Your changes could not be saved on this device.");
    }
  }, [cart, wishlist, hydrated]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(""), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const value = useMemo(() => ({
    cart,
    wishlist,
    cartCount: cart.reduce((total, item) => total + item.quantity, 0),
    wishlistCount: wishlist.length,
    getCartQuantity(productId) {
      return getCartQuantity(cart, productId);
    },
    showToast: setToast,
    addToCart(product, quantity = 1) {
      const result = addCartProduct(cartRef.current, product, quantity);
      updateCart(result.items);
      setToast(result.limited ? `Only ${result.available ?? 0} left.` : `${product.name} added to your cart.`);
      return result.added;
    },
    setQuantity(productId, quantity, currentProduct) {
      const result = setCartItemQuantity(cartRef.current, productId, quantity, currentProduct);
      updateCart(result.items);
      if (result.limited) setToast(`Only ${result.available ?? 0} left.`);
    },
    removeFromCart(productId) {
      const item = cartRef.current.find((entry) => entry.product.id === productId);
      updateCart(cartRef.current.filter((entry) => entry.product.id !== productId));
      if (item) setToast(`${item.product.name} removed from your cart.`);
    },
    toggleWishlist(product) {
      const exists = wishlist.some((item) => item.id === product.id);
      setWishlist((items) => items.some((item) => item.id === product.id)
        ? items.filter((item) => item.id !== product.id)
        : [...items, product]);
      setToast(exists ? `${product.name} removed from your wishlist.` : `${product.name} saved to your wishlist.`);
    },
    removeFromWishlist(productId) {
      const product = wishlist.find((item) => item.id === productId);
      setWishlist((items) => items.filter((item) => item.id !== productId));
      if (product) setToast(`${product.name} removed from your wishlist.`);
    },
    moveToCart(product) {
      const result = addCartProduct(cartRef.current, product);
      updateCart(result.items);
      if (result.added > 0) setWishlist((items) => items.filter((item) => item.id !== product.id));
      setToast(result.limited
        ? `Only ${result.available ?? 0} left.`
        : `${product.name} moved to your cart.`);
    },
    moveToWishlist(product) {
      updateCart(cartRef.current.filter((item) => item.product.id !== product.id));
      setWishlist((items) => items.some((item) => item.id === product.id) ? items : [...items, product]);
      setToast(`${product.name} saved for later.`);
    },
    clearCart() {
      updateCart([]);
    },
  }), [cart, wishlist, updateCart]);

  return (
    <ShopStoreContext.Provider value={value}>
      {children}
      <div className={`shop-toast${toast ? " is-visible" : ""}`} role="status" aria-live="polite">{toast}</div>
    </ShopStoreContext.Provider>
  );
}

export function useShopStore() {
  const store = useContext(ShopStoreContext);
  if (!store) throw new Error("useShopStore must be used within ShopStoreProvider.");
  return store;
}
