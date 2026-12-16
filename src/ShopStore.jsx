"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { addCartProduct, getCartProductKey, getCartQuantity, getProductStockLimit, normalizeCart, setCartItemQuantity } from "./lib/cartStock.js";
import { getDefaultProjectKitOption } from "./lib/projectKitOptions.js";

function withDefaultKitOption(product) {
  if (product?.type !== "project" || product.selectedKitOption || product.kitOptionId) return product;
  const option = getDefaultProjectKitOption(product);
  if (!option) return product;
  const id = String(option.id || option._id || "standard");
  return {
    ...product,
    price: Number(option.price) || 0,
    oldPrice: option.mrp ?? undefined,
    mrp: option.mrp ?? undefined,
    stock: option.stock ?? null,
    sku: option.sku || "",
    included: option.includes || [],
    selectedKitOption: { ...option, id },
  };
}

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
    getCartQuantity(productId, kitOptionId = "") {
      return getCartQuantity(cart, productId, kitOptionId);
    },
    showToast: setToast,
    addToCart(product, quantity = 1) {
      const selectedProduct = withDefaultKitOption(product);
      const result = addCartProduct(cartRef.current, selectedProduct, quantity);
      updateCart(result.items);
      setToast(result.limited ? `Only ${result.available ?? 0} left.` : `${selectedProduct.name} added to your cart.`);
      return result.added;
    },
    setQuantity(productId, quantity, currentProduct, kitOptionId = "") {
      const result = setCartItemQuantity(cartRef.current, productId, quantity, currentProduct, kitOptionId);
      updateCart(result.items);
      if (result.limited) setToast(`Only ${result.available ?? 0} left.`);
    },
    migrateCartItem(oldProduct, selectedProduct, quantity) {
      if (getProductStockLimit(selectedProduct) === 0) {
        const oldKey = getCartProductKey(oldProduct.id);
        updateCart(cartRef.current.map((item) => getCartProductKey(item.product.id) === oldKey
          ? { product: selectedProduct, quantity }
          : item));
        setToast(`${selectedProduct.name} (${selectedProduct.selectedKitOption?.name || "kit option"}) is out of stock.`);
        return;
      }
      const result = addCartProduct(cartRef.current, selectedProduct, quantity);
      const oldKey = getCartProductKey(oldProduct.id);
      updateCart(result.items.filter((item) => getCartProductKey(
        item.product.id,
        item.product.selectedKitOption?.id || item.product.kitOptionId || "",
      ) !== oldKey));
      if (result.limited) setToast(`Only ${result.available ?? 0} left.`);
    },
    removeFromCart(productId, kitOptionId = "") {
      const selectedItem = kitOptionId ? `${productId}::kit:${kitOptionId}` : productId;
      const item = cartRef.current.find((entry) => `${entry.product.id}${entry.product.selectedKitOption?.id ? `::kit:${entry.product.selectedKitOption.id}` : ""}` === selectedItem);
      updateCart(cartRef.current.filter((entry) => `${entry.product.id}${entry.product.selectedKitOption?.id ? `::kit:${entry.product.selectedKitOption.id}` : ""}` !== selectedItem));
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
      const selectedProduct = withDefaultKitOption(product);
      const result = addCartProduct(cartRef.current, selectedProduct);
      updateCart(result.items);
      if (result.added > 0) setWishlist((items) => items.filter((item) => item.id !== selectedProduct.id));
      setToast(result.limited
        ? `Only ${result.available ?? 0} left.`
        : `${selectedProduct.name} moved to your cart.`);
    },
    moveToWishlist(product) {
      const kitOptionId = product.selectedKitOption?.id || "";
      updateCart(cartRef.current.filter((item) => kitOptionId
        ? !(item.product.id === product.id && item.product.selectedKitOption?.id === kitOptionId)
        : item.product.id !== product.id));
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
