"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Header, Footer } from "./LandingPageTwo.jsx";
import { useAuth } from "./AuthStore.jsx";
import { useShopStore } from "./ShopStore.jsx";

const money = (amount) => `₹${Number(amount || 0).toLocaleString("en-IN")}`;
const imageUrl = (image, width = 320) =>
  `https://images.unsplash.com/${image}?auto=format&fit=crop&w=${width}&q=80`;

function formatDate(iso) {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return iso;
  }
}

function getOrderStatus(order) {
  if (order.status) return order.status;
  if (order.payment?.method === "cod") return "Confirmed";
  return "Processing";
}

function getTrackingStep(order) {
  if (typeof order.trackingStep === "number") return order.trackingStep;
  const st = getOrderStatus(order).toLowerCase();
  if (st.includes("deliver")) return 5;
  if (st.includes("out")) return 4;
  if (st.includes("transit") || st.includes("ship")) return 3;
  if (st.includes("pack")) return 2;
  return 1;
}

const TRACKING_STEPS = [
  "Order Placed",
  "Packed",
  "Shipped",
  "Out for Delivery",
  "Delivered",
];

const NAV_ITEMS = [
  { id: "overview", label: "Overview", icon: "grid" },
  { id: "profile", label: "My Profile", icon: "user" },
  { id: "orders", label: "My Orders", icon: "package" },
  { id: "addresses", label: "My Addresses", icon: "pin" },
  { id: "wishlist", label: "My Wishlist", icon: "heart" },
  { id: "cart", label: "My Cart", icon: "cart" },
  { id: "payments", label: "Saved Payment Methods", icon: "card" },
  { id: "notifications", label: "Notifications", icon: "bell" },
  { id: "support", label: "Help & Support", icon: "help" },
  { id: "security", label: "Change Password", icon: "lock" },
];

function NavIcon({ name }) {
  const icons = {
    grid: <path d="M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z" />,
    user: (
      <>
        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
        <circle cx="12" cy="7" r="4" />
      </>
    ),
    package: (
      <>
        <path d="M16.5 9.4l-9-5.19" />
        <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
        <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
        <line x1="12" y1="22.08" x2="12" y2="12" />
      </>
    ),
    pin: (
      <>
        <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
        <circle cx="12" cy="10" r="3" />
      </>
    ),
    heart: (
      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
    ),
    cart: (
      <>
        <circle cx="9" cy="21" r="1" />
        <circle cx="20" cy="21" r="1" />
        <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
      </>
    ),
    card: (
      <>
        <rect x="1" y="4" width="22" height="16" rx="2" ry="2" />
        <line x1="1" y1="10" x2="23" y2="10" />
      </>
    ),
    bell: (
      <>
        <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
        <path d="M13.73 21a2 2 0 0 1-3.46 0" />
      </>
    ),
    help: (
      <>
        <circle cx="12" cy="12" r="10" />
        <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
        <line x1="12" y1="17" x2="12.01" y2="17" />
      </>
    ),
    lock: (
      <>
        <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
      </>
    ),
    logout: (
      <>
        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
        <polyline points="16 17 21 12 16 7" />
        <line x1="21" y1="12" x2="9" y2="12" />
      </>
    ),
  };

  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {icons[name]}
    </svg>
  );
}

const EMPTY_ADDRESS = {
  label: "Home",
  fullName: "",
  email: "",
  mobile: "",
  address: "",
  landmark: "",
  city: "",
  state: "Delhi NCR",
  pincode: "",
  isDefault: false,
};

export default function CustomerDashboard() {
  const router = useRouter();
  const {
    user,
    hydrated,
    isAuthenticated,
    addresses,
    orders,
    paymentMethods,
    notifications,
    unreadNotificationsCount,
    supportRequests,
    logout,
    updateProfile,
    changePassword,
    addAddress,
    updateAddress,
    deleteAddress,
    setDefaultAddress,
    addPaymentMethod,
    deletePaymentMethod,
    setDefaultPaymentMethod,
    markNotificationRead,
    markAllNotificationsRead,
    createSupportRequest,
    refreshOrdersFromStorage,
  } = useAuth();

  const {
    cart,
    wishlist,
    cartCount,
    wishlistCount,
    setQuantity,
    removeFromCart,
    moveToCart,
    moveToWishlist,
    removeFromWishlist,
  } = useShopStore();

  const [activeTab, setActiveTab] = useState("overview");
  const [selectedOrderId, setSelectedOrderId] = useState(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [orderFilter, setOrderFilter] = useState("all");

  // Profile form
  const [profileName, setProfileName] = useState("");
  const [profileEmail, setProfileEmail] = useState("");
  const [profileMobile, setProfileMobile] = useState("");
  const [profileMsg, setProfileMsg] = useState({ type: "", text: "" });

  // Address form
  const [addressFormOpen, setAddressFormOpen] = useState(false);
  const [editingAddressId, setEditingAddressId] = useState(null);
  const [addrDraft, setAddrDraft] = useState(EMPTY_ADDRESS);
  const [addrError, setAddrError] = useState("");

  // Payment form
  const [payFormOpen, setPayFormOpen] = useState(false);
  const [payType, setPayType] = useState("upi");
  const [upiHandle, setUpiHandle] = useState("");
  const [upiLabel, setUpiLabel] = useState("");
  const [cardHolder, setCardHolder] = useState("");
  const [cardNumber, setCardNumber] = useState("");
  const [cardExpiry, setCardExpiry] = useState("");
  const [payMsg, setPayMsg] = useState({ type: "", text: "" });

  // Support form
  const [supportOrderId, setSupportOrderId] = useState("");
  const [supportType, setSupportType] = useState("Return Request");
  const [supportSubject, setSupportSubject] = useState("");
  const [supportReason, setSupportReason] = useState("");
  const [supportMsg, setSupportMsg] = useState({ type: "", text: "" });

  // Change password form
  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmNewPw, setConfirmNewPw] = useState("");
  const [showPwFields, setShowPwFields] = useState(false);
  const [pwMsg, setPwMsg] = useState({ type: "", text: "" });

  // Invoice print modal/view
  const [showInvoice, setShowInvoice] = useState(false);

  // Route Protection: redirect unauthenticated visitors to /login
  useEffect(() => {
    if (hydrated && !isAuthenticated) {
      router.replace("/login?redirect=/account");
    }
  }, [hydrated, isAuthenticated, router]);

  // Sync URL query ?tab=...&orderId=...
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get("tab");
    const orderParam = params.get("orderId");
    if (tabParam) {
      setActiveTab(tabParam);
    }
    if (orderParam) {
      setSelectedOrderId(orderParam);
      setActiveTab("order-details");
    }
    refreshOrdersFromStorage();
  }, [refreshOrdersFromStorage]);

  // Populate profile fields when user loads
  useEffect(() => {
    if (user) {
      setProfileName(user.fullName || "");
      setProfileEmail(user.email || "");
      setProfileMobile(user.mobile || "");
    }
  }, [user]);

  const selectedOrder = useMemo(
    () => orders.find((o) => o.orderId === selectedOrderId) || null,
    [orders, selectedOrderId]
  );

  const filteredOrders = useMemo(() => {
    if (orderFilter === "all") return orders;
    return orders.filter((o) => getOrderStatus(o).toLowerCase().includes(orderFilter));
  }, [orders, orderFilter]);

  const cartSubtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0),
    [cart]
  );

  if (!hydrated || !isAuthenticated || !user) {
    return (
      <div className="shop-page-frame">
        <Header />
        <main className="shop-main acct-guard-main">
          <div className="acct-guard-card">
            <div className="acct-spinner" aria-hidden="true" />
            <h2>Verifying your Mitra Shop session...</h2>
            <p>Protected customer area. Redirecting to sign in if needed.</p>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  const initials = user.fullName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join("");

  const selectTab = (tabId, orderId = null) => {
    setActiveTab(tabId);
    setSelectedOrderId(orderId);
    setShowInvoice(false);
    setMobileNavOpen(false);
  };

  const handleLogout = () => {
    logout();
    router.replace("/login");
  };

  const handleProfileSave = (e) => {
    e.preventDefault();
    if (profileName.trim().length < 2) {
      setProfileMsg({ type: "error", text: "Full name must be at least 2 characters." });
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(profileEmail.trim())) {
      setProfileMsg({ type: "error", text: "Enter a valid email address." });
      return;
    }
    if (profileMobile.replace(/\D/g, "").length !== 10) {
      setProfileMsg({ type: "error", text: "Enter a valid 10-digit mobile number." });
      return;
    }
    const res = updateProfile({
      fullName: profileName,
      email: profileEmail,
      mobile: profileMobile,
    });
    if (!res.ok) {
      setProfileMsg({ type: "error", text: res.error });
      return;
    }
    setProfileMsg({ type: "success", text: "Your profile has been updated." });
  };

  const openNewAddressForm = () => {
    setEditingAddressId(null);
    setAddrDraft({
      ...EMPTY_ADDRESS,
      fullName: user.fullName,
      email: user.email,
      mobile: user.mobile,
    });
    setAddrError("");
    setAddressFormOpen(true);
  };

  const openEditAddressForm = (addr) => {
    setEditingAddressId(addr.id);
    setAddrDraft({ ...EMPTY_ADDRESS, ...addr });
    setAddrError("");
    setAddressFormOpen(true);
  };

  const handleAddressSave = (e) => {
    e.preventDefault();
    if (
      !addrDraft.fullName.trim() ||
      addrDraft.mobile.replace(/\D/g, "").length !== 10 ||
      !addrDraft.address.trim() ||
      !addrDraft.city.trim() ||
      !/^\d{6}$/.test(addrDraft.pincode.trim())
    ) {
      setAddrError("Please enter full name, 10-digit mobile, street address, city, and 6-digit PIN code.");
      return;
    }
    if (editingAddressId) {
      updateAddress(editingAddressId, addrDraft);
    } else {
      addAddress(addrDraft);
    }
    setAddressFormOpen(false);
    setEditingAddressId(null);
  };

  const handleAddPayment = (e) => {
    e.preventDefault();
    setPayMsg({ type: "", text: "" });
    if (payType === "upi") {
      if (!/^[\w.-]+@[\w.-]+$/.test(upiHandle.trim())) {
        setPayMsg({ type: "error", text: "Enter a valid UPI ID (e.g. name@okaxis)." });
        return;
      }
      const res = addPaymentMethod({ type: "upi", upiHandle, label: upiLabel });
      if (!res.ok) {
        setPayMsg({ type: "error", text: res.error });
        return;
      }
      setUpiHandle("");
      setUpiLabel("");
      setPayFormOpen(false);
      setPayMsg({ type: "success", text: "UPI ID saved." });
    } else {
      if (!cardHolder.trim() || cardNumber.replace(/\D/g, "").length < 13 || !/^\d{2}\/\d{2}$/.test(cardExpiry.trim())) {
        setPayMsg({ type: "error", text: "Enter cardholder name, valid card number, and expiry (MM/YY)." });
        return;
      }
      const res = addPaymentMethod({ type: "card", cardNumber, expiry: cardExpiry, holderName: cardHolder });
      if (!res.ok) {
        setPayMsg({ type: "error", text: res.error });
        return;
      }
      setCardHolder("");
      setCardNumber("");
      setCardExpiry("");
      setPayFormOpen(false);
      setPayMsg({ type: "success", text: "Card tokenized & saved (only last 4 digits stored)." });
    }
  };

  const handleSupportSubmit = (e) => {
    e.preventDefault();
    if (!supportSubject.trim() || supportReason.trim().length < 10) {
      setSupportMsg({ type: "error", text: "Please enter a subject and at least 10 characters describing your request." });
      return;
    }
    createSupportRequest({
      orderId: supportOrderId,
      type: supportType,
      subject: supportSubject,
      reason: supportReason,
    });
    setSupportSubject("");
    setSupportReason("");
    setSupportOrderId("");
    setSupportMsg({ type: "success", text: "Your request has been logged in Demo Support." });
  };

  const handlePasswordChange = (e) => {
    e.preventDefault();
    setPwMsg({ type: "", text: "" });
    if (!currentPw) {
      setPwMsg({ type: "error", text: "Enter your current password." });
      return;
    }
    if (newPw.length < 6) {
      setPwMsg({ type: "error", text: "New password must be at least 6 characters." });
      return;
    }
    if (newPw !== confirmNewPw) {
      setPwMsg({ type: "error", text: "New passwords do not match." });
      return;
    }
    const res = changePassword({ currentPassword: currentPw, newPassword: newPw });
    if (!res.ok) {
      setPwMsg({ type: "error", text: res.error });
      return;
    }
    setCurrentPw("");
    setNewPw("");
    setConfirmNewPw("");
    setPwMsg({ type: "success", text: "Password updated successfully." });
  };

  return (
    <div className="shop-page-frame">
      <Header />
      <main className="shop-main acct-main">
        <div className="acct-shell">
          {/* Mobile Section Bar */}
          <div className="acct-mobile-bar">
            <div className="acct-mobile-user">
              <span className="acct-avatar acct-avatar--sm">{initials}</span>
              <div>
                <strong>{user.fullName}</strong>
                <small>Demo Account</small>
              </div>
            </div>
            <button
              type="button"
              className="acct-mobile-menu-btn"
              onClick={() => setMobileNavOpen((o) => !o)}
              aria-expanded={mobileNavOpen}
            >
              {mobileNavOpen ? "Close Menu ✕" : "Account Menu ☰"}
            </button>
          </div>

          <div className="acct-layout">
            {/* Sidebar Navigation */}
            <aside className={`acct-sidebar ${mobileNavOpen ? "is-open" : ""}`} aria-label="Customer dashboard navigation">
              <div className="acct-user-card">
                <div className="acct-avatar">{initials}</div>
                <div className="acct-user-meta">
                  <span className="acct-demo-pill">Demo Account</span>
                  <h2>{user.fullName}</h2>
                  <p>{user.email}</p>
                </div>
              </div>

              <nav className="acct-nav">
                {NAV_ITEMS.map((item) => {
                  const isActive =
                    activeTab === item.id ||
                    (activeTab === "order-details" && item.id === "orders");
                  let badge = null;
                  if (item.id === "orders" && orders.length > 0) badge = orders.length;
                  if (item.id === "wishlist" && wishlistCount > 0) badge = wishlistCount;
                  if (item.id === "cart" && cartCount > 0) badge = cartCount;
                  if (item.id === "notifications" && unreadNotificationsCount > 0) {
                    badge = unreadNotificationsCount;
                  }

                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={`acct-nav-item ${isActive ? "is-active" : ""}`}
                      onClick={() => selectTab(item.id)}
                    >
                      <NavIcon name={item.icon} />
                      <span>{item.label}</span>
                      {badge !== null && <b className="acct-nav-badge">{badge}</b>}
                    </button>
                  );
                })}
                <button type="button" className="acct-nav-item acct-nav-item--logout" onClick={handleLogout}>
                  <NavIcon name="logout" />
                  <span>Logout</span>
                </button>
              </nav>
            </aside>

            {/* Main Panel */}
            <section className="acct-content">
              {/* 1. OVERVIEW */}
              {activeTab === "overview" && (
                <div className="acct-section">
                  <div className="acct-hero-banner">
                    <div>
                      <span className="acct-eyebrow">CUSTOMER DASHBOARD</span>
                      <h1>Welcome back, {user.fullName.split(" ")[0]}</h1>
                      <p>
                        Manage your Mitra Shop orders, saved delivery addresses, wishlist, and account security from one place.
                      </p>
                    </div>
                    <a href="/landing-page-two#products" className="shop-button shop-button--outline acct-hero-cta">
                      Continue Shopping
                    </a>
                  </div>

                  <div className="acct-demo-notice">
                    <strong>Demo Mode Active:</strong> Account, orders, and payment methods are stored locally in your browser without a live backend server.
                  </div>

                  <div className="acct-stats-grid">
                    <button type="button" className="acct-stat-card" onClick={() => selectTab("orders")}>
                      <span className="acct-stat-label">Total Orders</span>
                      <strong className="acct-stat-value">{orders.length}</strong>
                      <small>View order history →</small>
                    </button>
                    <button type="button" className="acct-stat-card" onClick={() => selectTab("cart")}>
                      <span className="acct-stat-label">Items in Cart</span>
                      <strong className="acct-stat-value">{cartCount}</strong>
                      <small>{money(cartSubtotal)} subtotal →</small>
                    </button>
                    <button type="button" className="acct-stat-card" onClick={() => selectTab("wishlist")}>
                      <span className="acct-stat-label">Wishlist</span>
                      <strong className="acct-stat-value">{wishlistCount}</strong>
                      <small>Saved components →</small>
                    </button>
                    <button type="button" className="acct-stat-card" onClick={() => selectTab("addresses")}>
                      <span className="acct-stat-label">Saved Addresses</span>
                      <strong className="acct-stat-value">{addresses.length}</strong>
                      <small>Manage delivery locations →</small>
                    </button>
                  </div>

                  <div className="acct-card">
                    <div className="acct-card__head">
                      <h2>Recent Orders</h2>
                      <button type="button" className="acct-link-btn" onClick={() => selectTab("orders")}>
                        View all orders
                      </button>
                    </div>

                    {orders.length === 0 ? (
                      <div className="acct-empty-inline">
                        <p>You haven&apos;t placed any orders yet with this account.</p>
                        <a href="/landing-page-two#products" className="shop-button shop-button--small">
                          Explore Products
                        </a>
                      </div>
                    ) : (
                      <div className="acct-orders-list">
                        {orders.slice(0, 3).map((order) => (
                          <article key={order.orderId} className="acct-order-row">
                            <div>
                              <div className="acct-order-id">
                                <strong>#{order.orderId}</strong>
                                <span className={`acct-status-badge acct-status--${getOrderStatus(order).toLowerCase().replace(/\s+/g, "-")}`}>
                                  {getOrderStatus(order)}
                                </span>
                              </div>
                              <p className="acct-order-meta">
                                {formatDate(order.createdAt)} • {order.items.reduce((s, i) => s + i.quantity, 0)} item(s) • {order.payment?.label}
                              </p>
                            </div>
                            <div className="acct-order-right">
                              <strong>{money(order.pricing?.grandTotal)}</strong>
                              <button
                                type="button"
                                className="shop-button shop-button--small"
                                onClick={() => selectTab("order-details", order.orderId)}
                              >
                                Order Details
                              </button>
                            </div>
                          </article>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* 2. MY PROFILE */}
              {activeTab === "profile" && (
                <div className="acct-section">
                  <div className="acct-section-head">
                    <h1>My Profile</h1>
                    <p>Keep your personal details accurate for order updates and invoices.</p>
                  </div>

                  <div className="acct-card">
                    {profileMsg.text && (
                      <div className={`auth-alert auth-alert--${profileMsg.type}`}>{profileMsg.text}</div>
                    )}
                    <form className="acct-form" onSubmit={handleProfileSave}>
                      <div className="acct-form-grid">
                        <div className="auth-field">
                          <label htmlFor="prof-name">Full Name</label>
                          <input
                            id="prof-name"
                            type="text"
                            value={profileName}
                            onChange={(e) => setProfileName(e.target.value)}
                          />
                        </div>
                        <div className="auth-field">
                          <label htmlFor="prof-email">Email Address</label>
                          <input
                            id="prof-email"
                            type="email"
                            value={profileEmail}
                            onChange={(e) => setProfileEmail(e.target.value)}
                          />
                        </div>
                        <div className="auth-field">
                          <label htmlFor="prof-mobile">Mobile Number</label>
                          <input
                            id="prof-mobile"
                            type="tel"
                            value={profileMobile}
                            onChange={(e) => setProfileMobile(e.target.value)}
                          />
                        </div>
                        <div className="auth-field">
                          <label>Member Since</label>
                          <input type="text" value={formatDate(user.createdAt)} disabled />
                        </div>
                      </div>
                      <div className="acct-form-actions">
                        <button type="submit" className="shop-button shop-button--primary">
                          Save Profile Changes
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}

              {/* 3. MY ORDERS */}
              {activeTab === "orders" && (
                <div className="acct-section">
                  <div className="acct-section-head acct-section-head--row">
                    <div>
                      <h1>My Orders</h1>
                      <p>Track deliveries, review items, and open invoices.</p>
                    </div>
                    <select
                      aria-label="Filter orders by status"
                      className="acct-filter-select"
                      value={orderFilter}
                      onChange={(e) => setOrderFilter(e.target.value)}
                    >
                      <option value="all">All Orders ({orders.length})</option>
                      <option value="transit">In Transit</option>
                      <option value="deliver">Delivered</option>
                      <option value="process">Processing / Confirmed</option>
                    </select>
                  </div>

                  {filteredOrders.length === 0 ? (
                    <div className="acct-card acct-empty-inline">
                      <p>No orders match this filter yet.</p>
                      <a href="/landing-page-two#products" className="shop-button shop-button--primary">
                        Browse Mitra Shop
                      </a>
                    </div>
                  ) : (
                    <div className="acct-orders-stack">
                      {filteredOrders.map((order) => (
                        <article key={order.orderId} className="acct-card acct-order-card">
                          <div className="acct-order-card__top">
                            <div>
                              <span className="acct-eyebrow">ORDER ID</span>
                              <h3>#{order.orderId}</h3>
                              <p>Placed on {formatDate(order.createdAt)}</p>
                            </div>
                            <div className="acct-order-card__status">
                              <span className={`acct-status-badge acct-status--${getOrderStatus(order).toLowerCase().replace(/\s+/g, "-")}`}>
                                {getOrderStatus(order)}
                              </span>
                              <strong>{money(order.pricing?.grandTotal)}</strong>
                            </div>
                          </div>

                          <div className="acct-order-card__items">
                            {order.items.map((item) => (
                              <div key={item.id} className="acct-order-mini-item">
                                <img src={imageUrl(item.image, 120)} alt={item.name} />
                                <div>
                                  <strong>{item.name}</strong>
                                  <span>Qty: {item.quantity} × {money(item.price)}</span>
                                </div>
                              </div>
                            ))}
                          </div>

                          <div className="acct-order-card__foot">
                            <span>Payment: {order.payment?.label} ({order.payment?.status})</span>
                            <button
                              type="button"
                              className="shop-button shop-button--primary acct-btn-sm"
                              onClick={() => selectTab("order-details", order.orderId)}
                            >
                              View Order Details &amp; Invoice
                            </button>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* 4. ORDER DETAILS */}
              {activeTab === "order-details" && (
                <div className="acct-section">
                  <div className="acct-section-head acct-section-head--row">
                    <div>
                      <button type="button" className="auth-back-link" onClick={() => selectTab("orders")}>
                        ← Back to My Orders
                      </button>
                      <h1>{selectedOrder ? `Order #${selectedOrder.orderId}` : "Order Details"}</h1>
                      {selectedOrder && (
                        <p>Placed on {formatDate(selectedOrder.createdAt)} • {getOrderStatus(selectedOrder)}</p>
                      )}
                    </div>
                    {selectedOrder && (
                      <button
                        type="button"
                        className="shop-button shop-button--outline"
                        onClick={() => setShowInvoice((v) => !v)}
                      >
                        {showInvoice ? "Hide Invoice" : "View / Print Invoice"}
                      </button>
                    )}
                  </div>

                  {!selectedOrder ? (
                    <div className="acct-card acct-empty-inline">
                      <p>Order not found or belongs to another account.</p>
                      <button type="button" className="shop-button shop-button--primary" onClick={() => selectTab("orders")}>
                        Return to My Orders
                      </button>
                    </div>
                  ) : (
                    <>
                      {/* Delivery Tracking Stepper */}
                      <div className="acct-card">
                        <div className="acct-card__head">
                          <h2>Delivery Tracking</h2>
                          <span className="acct-track-eta">
                            {selectedOrder.estimatedDelivery
                              ? `Est. Delivery: ${formatDate(selectedOrder.estimatedDelivery)}`
                              : "Standard Dispatch"}
                          </span>
                        </div>
                        <div className="acct-stepper">
                          {TRACKING_STEPS.map((label, idx) => {
                            const currentStep = getTrackingStep(selectedOrder);
                            const done = idx + 1 <= currentStep;
                            return (
                              <div key={label} className={`acct-step ${done ? "is-done" : ""}`}>
                                <div className="acct-step__dot">{done ? "✓" : idx + 1}</div>
                                <span>{label}</span>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* Printable Invoice Preview */}
                      {showInvoice && (
                        <div className="acct-card acct-invoice">
                          <div className="acct-invoice__head">
                            <div>
                              <strong>MITRA SHOP — DEMO TAX INVOICE</strong>
                              <p>Order #{selectedOrder.orderId} • Date: {formatDate(selectedOrder.createdAt)}</p>
                            </div>
                            <button
                              type="button"
                              className="shop-button shop-button--small"
                              onClick={() => window.print()}
                            >
                              Print Invoice
                            </button>
                          </div>
                          <div className="acct-invoice__parties">
                            <div>
                              <small>BILLED TO</small>
                              <p><strong>{selectedOrder.customer?.fullName}</strong></p>
                              <p>{selectedOrder.customer?.email}</p>
                              <p>{selectedOrder.customer?.mobile}</p>
                            </div>
                            <div>
                              <small>SHIPPED TO</small>
                              <p>{selectedOrder.shippingAddress?.address}</p>
                              <p>{selectedOrder.shippingAddress?.city}, {selectedOrder.shippingAddress?.state} - {selectedOrder.shippingAddress?.pincode}</p>
                            </div>
                          </div>
                          <table className="acct-invoice__table">
                            <thead>
                              <tr>
                                <th>Item</th>
                                <th>Qty</th>
                                <th>Unit Price</th>
                                <th>Total</th>
                              </tr>
                            </thead>
                            <tbody>
                              {selectedOrder.items.map((item) => (
                                <tr key={item.id}>
                                  <td>{item.name}</td>
                                  <td>{item.quantity}</td>
                                  <td>{money(item.price)}</td>
                                  <td>{money(item.total)}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}

                      <div className="acct-detail-grid">
                        <div className="acct-card">
                          <h2>Items Ordered ({selectedOrder.items.length})</h2>
                          <div className="acct-detail-items">
                            {selectedOrder.items.map((item) => (
                              <div key={item.id} className="acct-detail-item">
                                <img src={imageUrl(item.image, 160)} alt={item.name} />
                                <div className="acct-detail-item__info">
                                  <span className="acct-item-cat">{item.category}</span>
                                  <a href={`/product/${item.id}`}>{item.name}</a>
                                  <p>Qty: {item.quantity} × {money(item.price)}</p>
                                </div>
                                <strong>{money(item.total)}</strong>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="acct-detail-side">
                          <div className="acct-card">
                            <h2>Payment &amp; Summary</h2>
                            <div className="acct-summary-row">
                              <span>Method</span>
                              <strong>{selectedOrder.payment?.label}</strong>
                            </div>
                            <div className="acct-summary-row">
                              <span>Status</span>
                              <strong>{selectedOrder.payment?.status}</strong>
                            </div>
                            <hr className="acct-divider" />
                            <div className="acct-summary-row">
                              <span>Subtotal</span>
                              <span>{money(selectedOrder.pricing?.subtotal)}</span>
                            </div>
                            {selectedOrder.pricing?.discount > 0 && (
                              <div className="acct-summary-row acct-summary-row--green">
                                <span>Discount ({selectedOrder.pricing.couponCode})</span>
                                <span>−{money(selectedOrder.pricing.discount)}</span>
                              </div>
                            )}
                            <div className="acct-summary-row">
                              <span>Shipping</span>
                              <span>{selectedOrder.pricing?.shipping === 0 ? "FREE" : money(selectedOrder.pricing?.shipping)}</span>
                            </div>
                            <div className="acct-summary-total">
                              <span>Grand Total</span>
                              <strong>{money(selectedOrder.pricing?.grandTotal)}</strong>
                            </div>
                          </div>

                          <div className="acct-card">
                            <h2>Delivery Address</h2>
                            <p className="acct-addr-block">
                              <strong>{selectedOrder.shippingAddress?.fullName}</strong><br />
                              {selectedOrder.shippingAddress?.address}<br />
                              {selectedOrder.shippingAddress?.landmark && <>{selectedOrder.shippingAddress.landmark}<br /></>}
                              {selectedOrder.shippingAddress?.city}, {selectedOrder.shippingAddress?.state} — {selectedOrder.shippingAddress?.pincode}<br />
                              Phone: {selectedOrder.shippingAddress?.mobile}
                            </p>
                          </div>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* 5. MY ADDRESSES */}
              {activeTab === "addresses" && (
                <div className="acct-section">
                  <div className="acct-section-head acct-section-head--row">
                    <div>
                      <h1>My Addresses</h1>
                      <p>Manage delivery addresses synced with Mitra Shop checkout.</p>
                    </div>
                    <button type="button" className="shop-button shop-button--primary" onClick={openNewAddressForm}>
                      + Add New Address
                    </button>
                  </div>

                  {addressFormOpen && (
                    <div className="acct-card">
                      <h2>{editingAddressId ? "Edit Delivery Address" : "Add New Delivery Address"}</h2>
                      {addrError && <div className="auth-alert auth-alert--error">{addrError}</div>}
                      <form className="acct-form" onSubmit={handleAddressSave}>
                        <div className="acct-form-grid">
                          <div className="auth-field">
                            <label htmlFor="addr-label">Address Label</label>
                            <input
                              id="addr-label"
                              type="text"
                              value={addrDraft.label}
                              onChange={(e) => setAddrDraft({ ...addrDraft, label: e.target.value })}
                              placeholder="Home, Lab, Office"
                            />
                          </div>
                          <div className="auth-field">
                            <label htmlFor="addr-name">Recipient Name</label>
                            <input
                              id="addr-name"
                              type="text"
                              value={addrDraft.fullName}
                              onChange={(e) => setAddrDraft({ ...addrDraft, fullName: e.target.value })}
                            />
                          </div>
                          <div className="auth-field">
                            <label htmlFor="addr-mobile">Mobile Number</label>
                            <input
                              id="addr-mobile"
                              type="tel"
                              value={addrDraft.mobile}
                              onChange={(e) => setAddrDraft({ ...addrDraft, mobile: e.target.value })}
                            />
                          </div>
                          <div className="auth-field">
                            <label htmlFor="addr-pincode">PIN Code</label>
                            <input
                              id="addr-pincode"
                              type="text"
                              maxLength={6}
                              value={addrDraft.pincode}
                              onChange={(e) => setAddrDraft({ ...addrDraft, pincode: e.target.value })}
                            />
                          </div>
                          <div className="auth-field acct-span-2">
                            <label htmlFor="addr-street">Flat / House No. / Street</label>
                            <input
                              id="addr-street"
                              type="text"
                              value={addrDraft.address}
                              onChange={(e) => setAddrDraft({ ...addrDraft, address: e.target.value })}
                            />
                          </div>
                          <div className="auth-field">
                            <label htmlFor="addr-landmark">Landmark (Optional)</label>
                            <input
                              id="addr-landmark"
                              type="text"
                              value={addrDraft.landmark}
                              onChange={(e) => setAddrDraft({ ...addrDraft, landmark: e.target.value })}
                            />
                          </div>
                          <div className="auth-field">
                            <label htmlFor="addr-city">City</label>
                            <input
                              id="addr-city"
                              type="text"
                              value={addrDraft.city}
                              onChange={(e) => setAddrDraft({ ...addrDraft, city: e.target.value })}
                            />
                          </div>
                          <div className="auth-field">
                            <label htmlFor="addr-state">State</label>
                            <select
                              id="addr-state"
                              value={addrDraft.state}
                              onChange={(e) => setAddrDraft({ ...addrDraft, state: e.target.value })}
                            >
                              <option value="Delhi NCR">Delhi NCR</option>
                              <option value="Maharashtra">Maharashtra</option>
                              <option value="Karnataka">Karnataka</option>
                              <option value="Tamil Nadu">Tamil Nadu</option>
                              <option value="Telangana">Telangana</option>
                              <option value="Gujarat">Gujarat</option>
                              <option value="West Bengal">West Bengal</option>
                              <option value="Uttar Pradesh">Uttar Pradesh</option>
                              <option value="Other">Other</option>
                            </select>
                          </div>
                        </div>
                        <label className="auth-checkbox">
                          <input
                            type="checkbox"
                            checked={addrDraft.isDefault}
                            onChange={(e) => setAddrDraft({ ...addrDraft, isDefault: e.target.checked })}
                          />
                          <span>Set as default delivery address</span>
                        </label>
                        <div className="acct-form-actions">
                          <button type="submit" className="shop-button shop-button--primary">
                            Save Address
                          </button>
                          <button
                            type="button"
                            className="shop-button shop-button--outline"
                            onClick={() => setAddressFormOpen(false)}
                          >
                            Cancel
                          </button>
                        </div>
                      </form>
                    </div>
                  )}

                  {addresses.length === 0 ? (
                    <div className="acct-card acct-empty-inline">
                      <p>No saved addresses yet. Add one for faster checkout.</p>
                    </div>
                  ) : (
                    <div className="acct-address-grid">
                      {addresses.map((addr) => (
                        <article key={addr.id} className={`acct-card acct-address-card ${addr.isDefault ? "is-default" : ""}`}>
                          <div className="acct-address-card__head">
                            <span className="acct-address-label">{addr.label || "Address"}</span>
                            {addr.isDefault && <span className="acct-default-badge">Default</span>}
                          </div>
                          <strong>{addr.fullName}</strong>
                          <p>
                            {addr.address}
                            {addr.landmark ? `, ${addr.landmark}` : ""}
                            <br />
                            {addr.city}, {addr.state} — {addr.pincode}
                            <br />
                            Mobile: {addr.mobile}
                          </p>
                          <div className="acct-address-card__actions">
                            <button type="button" onClick={() => openEditAddressForm(addr)}>Edit</button>
                            {!addr.isDefault && (
                              <button type="button" onClick={() => setDefaultAddress(addr.id)}>Set Default</button>
                            )}
                            <button type="button" className="is-danger" onClick={() => deleteAddress(addr.id)}>Delete</button>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* 6. MY WISHLIST */}
              {activeTab === "wishlist" && (
                <div className="acct-section">
                  <div className="acct-section-head acct-section-head--row">
                    <div>
                      <h1>My Wishlist ({wishlistCount})</h1>
                      <p>Items saved from across Mitra Shop.</p>
                    </div>
                    <a href="/wishlist" className="shop-button shop-button--outline">
                      Open Full Wishlist Page
                    </a>
                  </div>

                  {wishlist.length === 0 ? (
                    <div className="acct-card acct-empty-inline">
                      <p>Your wishlist is empty. Save products you want to build with later.</p>
                      <a href="/landing-page-two#products" className="shop-button shop-button--primary">
                        Browse Products
                      </a>
                    </div>
                  ) : (
                    <div className="acct-wishlist-grid">
                      {wishlist.map((product) => (
                        <article key={product.id} className="acct-card acct-wish-card">
                          <a href={`/product/${product.id}`} className="acct-wish-card__img">
                            <img src={imageUrl(product.image, 360)} alt={product.name} />
                          </a>
                          <div className="acct-wish-card__body">
                            <span className="acct-item-cat">{product.category}</span>
                            <h3><a href={`/product/${product.id}`}>{product.name}</a></h3>
                            <strong className="acct-wish-price">{money(product.price)}</strong>
                            <div className="acct-wish-card__actions">
                              <button
                                type="button"
                                className="shop-button shop-button--primary acct-btn-sm"
                                onClick={() => moveToCart(product)}
                              >
                                Move to Cart
                              </button>
                              <button
                                type="button"
                                className="acct-link-btn is-danger"
                                onClick={() => removeFromWishlist(product.id)}
                              >
                                Remove
                              </button>
                            </div>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* 7. MY CART */}
              {activeTab === "cart" && (
                <div className="acct-section">
                  <div className="acct-section-head acct-section-head--row">
                    <div>
                      <h1>My Cart ({cartCount})</h1>
                      <p>Live cart synced with Mitra Shop.</p>
                    </div>
                    {cart.length > 0 && (
                      <a href="/checkout" className="shop-button shop-button--primary">
                        Proceed to Checkout • {money(cartSubtotal)}
                      </a>
                    )}
                  </div>

                  {cart.length === 0 ? (
                    <div className="acct-card acct-empty-inline">
                      <p>Your cart is currently empty.</p>
                      <a href="/landing-page-two#products" className="shop-button shop-button--primary">
                        Shop Components
                      </a>
                    </div>
                  ) : (
                    <div className="acct-card">
                      <div className="acct-cart-list">
                        {cart.map(({ product, quantity }) => (
                          <div key={product.id} className="acct-cart-row">
                            <img src={imageUrl(product.image, 160)} alt={product.name} />
                            <div className="acct-cart-row__info">
                              <span className="acct-item-cat">{product.category}</span>
                              <a href={`/product/${product.id}`}>{product.name}</a>
                              <div className="acct-cart-row__controls">
                                <div className="shop-quantity">
                                  <button
                                    type="button"
                                    aria-label="Decrease quantity"
                                    disabled={quantity <= 1}
                                    onClick={() => setQuantity(product.id, quantity - 1)}
                                  >
                                    −
                                  </button>
                                  <span>{quantity}</span>
                                  <button
                                    type="button"
                                    aria-label="Increase quantity"
                                    onClick={() => setQuantity(product.id, quantity + 1)}
                                  >
                                    +
                                  </button>
                                </div>
                                <button type="button" className="acct-link-btn" onClick={() => moveToWishlist(product)}>
                                  Save for later
                                </button>
                                <button type="button" className="acct-link-btn is-danger" onClick={() => removeFromCart(product.id)}>
                                  Remove
                                </button>
                              </div>
                            </div>
                            <strong className="acct-cart-row__total">{money(product.price * quantity)}</strong>
                          </div>
                        ))}
                      </div>
                      <div className="acct-cart-footer">
                        <div>
                          <span>Estimated Subtotal</span>
                          <strong>{money(cartSubtotal)}</strong>
                        </div>
                        <a href="/checkout" className="shop-button shop-button--primary">
                          Continue to Checkout →
                        </a>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* 8. SAVED PAYMENT METHODS */}
              {activeTab === "payments" && (
                <div className="acct-section">
                  <div className="acct-section-head acct-section-head--row">
                    <div>
                      <h1>Saved Payment Methods</h1>
                      <p>Displayed securely with masked tokens. Raw card numbers and CVVs are never stored.</p>
                    </div>
                    <button type="button" className="shop-button shop-button--primary" onClick={() => setPayFormOpen((v) => !v)}>
                      {payFormOpen ? "Close Form" : "+ Add Payment Method"}
                    </button>
                  </div>

                  {payMsg.text && <div className={`auth-alert auth-alert--${payMsg.type}`}>{payMsg.text}</div>}

                  {payFormOpen && (
                    <div className="acct-card">
                      <div className="acct-pay-switch">
                        <button
                          type="button"
                          className={payType === "upi" ? "is-active" : ""}
                          onClick={() => setPayType("upi")}
                        >
                          UPI ID
                        </button>
                        <button
                          type="button"
                          className={payType === "card" ? "is-active" : ""}
                          onClick={() => setPayType("card")}
                        >
                          Tokenized Card (Demo)
                        </button>
                      </div>
                      <form className="acct-form" onSubmit={handleAddPayment}>
                        {payType === "upi" ? (
                          <div className="acct-form-grid">
                            <div className="auth-field">
                              <label htmlFor="pay-upi">UPI Handle</label>
                              <input
                                id="pay-upi"
                                type="text"
                                value={upiHandle}
                                onChange={(e) => setUpiHandle(e.target.value)}
                                placeholder="username@okaxis"
                              />
                            </div>
                            <div className="auth-field">
                              <label htmlFor="pay-upi-label">Nickname (Optional)</label>
                              <input
                                id="pay-upi-label"
                                type="text"
                                value={upiLabel}
                                onChange={(e) => setUpiLabel(e.target.value)}
                                placeholder="Google Pay / PhonePe"
                              />
                            </div>
                          </div>
                        ) : (
                          <div className="acct-form-grid">
                            <div className="auth-field">
                              <label htmlFor="pay-holder">Cardholder Name</label>
                              <input
                                id="pay-holder"
                                type="text"
                                value={cardHolder}
                                onChange={(e) => setCardHolder(e.target.value)}
                                placeholder="Name on card"
                              />
                            </div>
                            <div className="auth-field">
                              <label htmlFor="pay-num">Card Number (only last 4 stored)</label>
                              <input
                                id="pay-num"
                                type="text"
                                value={cardNumber}
                                onChange={(e) => setCardNumber(e.target.value)}
                                placeholder="4111 •••• •••• 4242"
                              />
                            </div>
                            <div className="auth-field">
                              <label htmlFor="pay-exp">Expiry (MM/YY)</label>
                              <input
                                id="pay-exp"
                                type="text"
                                maxLength={5}
                                value={cardExpiry}
                                onChange={(e) => setCardExpiry(e.target.value)}
                                placeholder="08/28"
                              />
                            </div>
                          </div>
                        )}
                        <div className="acct-form-actions">
                          <button type="submit" className="shop-button shop-button--primary">
                            Save Securely
                          </button>
                        </div>
                      </form>
                    </div>
                  )}

                  {paymentMethods.length === 0 ? (
                    <div className="acct-card acct-empty-inline">
                      <p>No saved payment methods yet.</p>
                    </div>
                  ) : (
                    <div className="acct-payment-grid">
                      {paymentMethods.map((pm) => (
                        <article key={pm.id} className={`acct-card acct-payment-card ${pm.isDefault ? "is-default" : ""}`}>
                          <div className="acct-address-card__head">
                            <span className="acct-address-label">
                              {pm.type === "upi" ? "UPI" : pm.brand}
                            </span>
                            {pm.isDefault && <span className="acct-default-badge">Default</span>}
                          </div>
                          {pm.type === "upi" ? (
                            <>
                              <strong>{pm.upiHandle}</strong>
                              <p>{pm.label || "UPI Handle"}</p>
                            </>
                          ) : (
                            <>
                              <strong>{pm.brand} •••• {pm.last4}</strong>
                              <p>{pm.holderName} • Expires {pm.expiry}</p>
                            </>
                          )}
                          <div className="acct-address-card__actions">
                            {!pm.isDefault && (
                              <button type="button" onClick={() => setDefaultPaymentMethod(pm.id)}>Set Default</button>
                            )}
                            <button type="button" className="is-danger" onClick={() => deletePaymentMethod(pm.id)}>Remove</button>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* 9. NOTIFICATIONS */}
              {activeTab === "notifications" && (
                <div className="acct-section">
                  <div className="acct-section-head acct-section-head--row">
                    <div>
                      <h1>Notifications</h1>
                      <p>Order updates, dispatch alerts, and account messages.</p>
                    </div>
                    {unreadNotificationsCount > 0 && (
                      <button type="button" className="shop-button shop-button--outline" onClick={markAllNotificationsRead}>
                        Mark All as Read
                      </button>
                    )}
                  </div>

                  {notifications.length === 0 ? (
                    <div className="acct-card acct-empty-inline">
                      <p>You have no notifications right now.</p>
                    </div>
                  ) : (
                    <div className="acct-notif-list">
                      {notifications.map((n) => (
                        <article key={n.id} className={`acct-card acct-notif-item ${!n.read ? "is-unread" : ""}`}>
                          <div className="acct-notif-item__body">
                            <div className="acct-notif-item__head">
                              <strong>{n.title}</strong>
                              <small>{formatDate(n.date)}</small>
                            </div>
                            <p>{n.message}</p>
                          </div>
                          {!n.read && (
                            <button
                              type="button"
                              className="shop-button shop-button--small"
                              onClick={() => markNotificationRead(n.id)}
                            >
                              Mark Read
                            </button>
                          )}
                        </article>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* 10. HELP & SUPPORT / RETURN & REFUND */}
              {activeTab === "support" && (
                <div className="acct-section">
                  <div className="acct-section-head">
                    <h1>Help &amp; Support / Returns</h1>
                    <p>Raise a return, refund, or technical support request for your orders.</p>
                  </div>

                  <div className="acct-card">
                    <h2>Submit a Request</h2>
                    {supportMsg.text && <div className={`auth-alert auth-alert--${supportMsg.type}`}>{supportMsg.text}</div>}
                    <form className="acct-form" onSubmit={handleSupportSubmit}>
                      <div className="acct-form-grid">
                        <div className="auth-field">
                          <label htmlFor="sup-type">Request Type</label>
                          <select
                            id="sup-type"
                            value={supportType}
                            onChange={(e) => setSupportType(e.target.value)}
                          >
                            <option value="Return Request">Return Request</option>
                            <option value="Refund Request">Refund Request</option>
                            <option value="Support">General / Technical Support</option>
                          </select>
                        </div>
                        <div className="auth-field">
                          <label htmlFor="sup-order">Related Order (Optional)</label>
                          <select
                            id="sup-order"
                            value={supportOrderId}
                            onChange={(e) => setSupportOrderId(e.target.value)}
                          >
                            <option value="">General Inquiry</option>
                            {orders.map((o) => (
                              <option key={o.orderId} value={o.orderId}>
                                #{o.orderId} ({money(o.pricing?.grandTotal)})
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="auth-field acct-span-2">
                          <label htmlFor="sup-subject">Subject</label>
                          <input
                            id="sup-subject"
                            type="text"
                            value={supportSubject}
                            onChange={(e) => setSupportSubject(e.target.value)}
                            placeholder="Brief summary of your issue or return"
                          />
                        </div>
                        <div className="auth-field acct-span-2">
                          <label htmlFor="sup-reason">Details</label>
                          <textarea
                            id="sup-reason"
                            rows={3}
                            value={supportReason}
                            onChange={(e) => setSupportReason(e.target.value)}
                            placeholder="Describe the item condition, refund reason, or question..."
                          />
                        </div>
                      </div>
                      <div className="acct-form-actions">
                        <button type="submit" className="shop-button shop-button--primary">
                          Submit Request
                        </button>
                      </div>
                    </form>
                  </div>

                  <div className="acct-card">
                    <h2>Your Requests ({supportRequests.length})</h2>
                    {supportRequests.length === 0 ? (
                      <p className="acct-muted">No support or return requests submitted yet.</p>
                    ) : (
                      <div className="acct-orders-list">
                        {supportRequests.map((req) => (
                          <article key={req.id} className="acct-order-row">
                            <div>
                              <div className="acct-order-id">
                                <strong>{req.id}</strong>
                                <span className="acct-address-label">{req.type}</span>
                                <span className="acct-status-badge">{req.status}</span>
                              </div>
                              <p className="acct-support-subject">{req.subject}</p>
                              <p className="acct-order-meta">
                                Order: {req.orderId} • {formatDate(req.createdAt)}
                              </p>
                            </div>
                          </article>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* 11. CHANGE PASSWORD & LOGOUT */}
              {activeTab === "security" && (
                <div className="acct-section">
                  <div className="acct-section-head">
                    <h1>Change Password &amp; Session</h1>
                    <p>Update your demo account password or sign out of this device.</p>
                  </div>

                  <div className="acct-card">
                    <h2>Update Password</h2>
                    {pwMsg.text && <div className={`auth-alert auth-alert--${pwMsg.type}`}>{pwMsg.text}</div>}
                    <form className="acct-form" onSubmit={handlePasswordChange}>
                      <div className="acct-form-grid">
                        <div className="auth-field">
                          <label htmlFor="pw-current">Current Password</label>
                          <input
                            id="pw-current"
                            type={showPwFields ? "text" : "password"}
                            value={currentPw}
                            onChange={(e) => setCurrentPw(e.target.value)}
                          />
                        </div>
                        <div className="auth-field">
                          <label htmlFor="pw-new">New Password</label>
                          <input
                            id="pw-new"
                            type={showPwFields ? "text" : "password"}
                            value={newPw}
                            onChange={(e) => setNewPw(e.target.value)}
                          />
                        </div>
                        <div className="auth-field">
                          <label htmlFor="pw-confirm">Confirm New Password</label>
                          <input
                            id="pw-confirm"
                            type={showPwFields ? "text" : "password"}
                            value={confirmNewPw}
                            onChange={(e) => setConfirmNewPw(e.target.value)}
                          />
                        </div>
                      </div>
                      <label className="auth-checkbox">
                        <input
                          type="checkbox"
                          checked={showPwFields}
                          onChange={(e) => setShowPwFields(e.target.checked)}
                        />
                        <span>Show passwords</span>
                      </label>
                      <div className="acct-form-actions">
                        <button type="submit" className="shop-button shop-button--primary">
                          Update Password
                        </button>
                      </div>
                    </form>
                  </div>

                  <div className="acct-card acct-logout-card">
                    <div>
                      <h2>Sign Out of Mitra Shop</h2>
                      <p>Ends your current demo session on this browser. Your saved cart and demo data remain stored locally.</p>
                    </div>
                    <button type="button" className="shop-button shop-button--outline acct-logout-btn" onClick={handleLogout}>
                      Logout Now
                    </button>
                  </div>
                </div>
              )}
            </section>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
