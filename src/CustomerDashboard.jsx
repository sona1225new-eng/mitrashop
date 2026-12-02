"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Header, Footer } from "./LandingPageTwo.jsx";
import { useAuth } from "./AuthStore.jsx";
import { productImageUrl } from "./StorefrontData.jsx";

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "orders", label: "My Orders" },
  { id: "addresses", label: "Addresses and Location" },
  { id: "profile", label: "Profile" },
];

const ORDER_STEPS = ["Placed", "Packed", "Shipped", "Out for delivery", "Delivered"];
const STATUS_OPTIONS = [...ORDER_STEPS, "Cancelled"];
const EMPTY_ADDRESS = {
  label: "Home",
  fullName: "",
  mobile: "",
  address: "",
  landmark: "",
  city: "",
  state: "",
  pincode: "",
  lat: "",
  lng: "",
};

const money = (amount) => `₹${Number(amount || 0).toLocaleString("en-IN")}`;
const imageUrl = (image) => {
  if (!image) return "";
  if (/^https?:\/\//i.test(image)) return image;
  return productImageUrl(image, 144, 80);
};

function formatDate(date) {
  if (!date) return "—";
  const parsed = new Date(date);
  return Number.isNaN(parsed.getTime())
    ? String(date)
    : parsed.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function orderStatus(order) {
  const status = String(order?.status || "").toLowerCase();
  if (status.includes("cancel")) return "Cancelled";
  if (status.includes("deliver") && status.includes("out")) return "Out for delivery";
  if (status.includes("deliver")) return "Delivered";
  if (status.includes("ship") || status.includes("transit")) return "Shipped";
  if (status.includes("pack") || status.includes("process")) return "Packed";
  return "Placed";
}

function orderTotal(order) {
  return order?.pricing?.grandTotal ?? order?.total ?? 0;
}

function addressText(address) {
  if (!address) return "No delivery address saved";
  return [
    address.address,
    address.landmark,
    [address.city, address.state, address.pincode].filter(Boolean).join(", "),
  ].filter(Boolean).join(", ");
}

function hasCoordinates(address) {
  const lat = Number(address?.lat);
  const lng = Number(address?.lng);
  return Number.isFinite(lat) && lat >= -90 && lat <= 90
    && Number.isFinite(lng) && lng >= -180 && lng <= 180
    && address?.lat !== "" && address?.lng !== "";
}

function mapLink(address) {
  if (hasCoordinates(address)) {
    const lat = Number(address.lat);
    const lng = Number(address.lng);
    return `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=16/${lat}/${lng}`;
  }
  return `https://www.openstreetmap.org/search?query=${encodeURIComponent(addressText(address))}`;
}

function LocationMap({ address }) {
  if (!hasCoordinates(address)) return null;
  const lat = Number(address.lat);
  const lng = Number(address.lng);
  const delta = 0.008;
  const bbox = `${lng - delta},${lat - delta},${lng + delta},${lat + delta}`;
  const src = `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat},${lng}`;
  return (
    <iframe
      className="account-map"
      title={`Map for ${address.label || "delivery"} address`}
      src={src}
      loading="lazy"
      referrerPolicy="no-referrer"
    />
  );
}

function FormField({ label, value, onChange, error, type = "text", ...props }) {
  const id = `account-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  return (
    <label className="account-field" htmlFor={id}>
      <span>{label}</span>
      <input
        id={id}
        type={type}
        value={value}
        onChange={onChange}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        {...props}
      />
      {error && <small className="account-field-error" id={`${id}-error`}>{error}</small>}
    </label>
  );
}

function AddressDetails({ address }) {
  return (
    <div className="account-address-details">
      <strong>{address?.fullName || "Delivery address"}</strong>
      <p>{addressText(address)}</p>
      {address?.mobile && <p>Phone: {address.mobile}</p>}
      {hasCoordinates(address) && (
        <p className="account-coordinates">Location: {Number(address.lat).toFixed(5)}, {Number(address.lng).toFixed(5)}</p>
      )}
      <a className="account-text-link" href={mapLink(address)} target="_blank" rel="noreferrer">
        View on map <span aria-hidden="true">↗</span>
      </a>
      <LocationMap address={address} />
    </div>
  );
}

function OrderTimeline({ status }) {
  const currentStep = ORDER_STEPS.indexOf(status);
  return (
    <ol className={`account-timeline${status === "Cancelled" ? " is-cancelled" : ""}`} aria-label={`Order status: ${status}`}>
      {ORDER_STEPS.map((step, index) => {
        const complete = status !== "Cancelled" && currentStep >= index;
        return (
          <li className={complete ? "is-complete" : ""} key={step}>
            <span className="account-timeline-dot" aria-hidden="true">{complete ? "✓" : index + 1}</span>
            <span>{step}</span>
          </li>
        );
      })}
      {status === "Cancelled" && <li className="account-cancelled-step">Cancelled</li>}
    </ol>
  );
}

export default function CustomerDashboard() {
  const router = useRouter();
  const {
    user,
    hydrated,
    isAuthenticated,
    addresses,
    orders,
    logout,
    updateProfile,
    changePassword,
    addAddress,
    updateAddress,
    deleteAddress,
    setDefaultAddress,
  } = useAuth();

  const [activeTab, setActiveTab] = useState("overview");
  const [orderStatusFilter, setOrderStatusFilter] = useState("all");
  const [orderAddressFilter, setOrderAddressFilter] = useState("all");
  const [addressDraft, setAddressDraft] = useState(null);
  const [editingAddressId, setEditingAddressId] = useState(null);
  const [addressErrors, setAddressErrors] = useState({});
  const [locationLoading, setLocationLoading] = useState(false);
  const [locationError, setLocationError] = useState("");
  const [profileName, setProfileName] = useState("");
  const [profilePhone, setProfilePhone] = useState("");
  const [profileMessage, setProfileMessage] = useState("");
  const [passwordDraft, setPasswordDraft] = useState({ current: "", next: "", confirm: "" });
  const [passwordMessage, setPasswordMessage] = useState("");
  const [databaseOrders, setDatabaseOrders] = useState(null);

  useEffect(() => {
    if (hydrated && !isAuthenticated) router.replace("/login?redirect=/account");
  }, [hydrated, isAuthenticated, router]);

  useEffect(() => {
    if (user) {
      setProfileName(user.fullName || "");
      setProfilePhone(user.mobile || "");
    }
  }, [user]);

  useEffect(() => {
    if (!hydrated || !isAuthenticated) return;
    let active = true;
    const loadOrders = () => {
      fetch("/api/orders", { cache: "no-store" })
        .then(async (response) => {
          const result = await response.json();
          if (!response.ok) throw new Error(result.error || "Could not load your orders.");
          if (active) setDatabaseOrders(result.items || []);
        })
        .catch((error) => {
          console.error("Could not load customer orders from the database:", error);
          if (active) setDatabaseOrders(null);
        });
    };
    loadOrders();
    window.addEventListener("focus", loadOrders);
    const interval = window.setInterval(loadOrders, 30000);
    return () => {
      active = false;
      window.removeEventListener("focus", loadOrders);
      window.clearInterval(interval);
    };
  }, [hydrated, isAuthenticated, user?.id]);

  const actualOrders = useMemo(
    () => (databaseOrders ?? orders)
      .filter((order) => !order.isDemo)
      .slice()
      .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()),
    [orders, databaseOrders],
  );
  const activeOrders = actualOrders.filter((order) => !["Delivered", "Cancelled"].includes(orderStatus(order))).length;
  const defaultAddress = addresses.find((address) => address.isDefault) || addresses[0] || null;
  const filteredOrders = actualOrders.filter((order) => {
    const statusMatches = orderStatusFilter === "all" || orderStatus(order) === orderStatusFilter;
    const addressMatches = orderAddressFilter === "all" || addresses.some((address) =>
      address.id === orderAddressFilter && sameAddress(address, order.shippingAddress));
    return statusMatches && addressMatches;
  });

  function sameAddress(first, second) {
    if (!first || !second) return false;
    if (first.id && second.id && first.id === second.id) return true;
    const normalize = (value) => String(value || "").trim().toLowerCase().replace(/\s+/g, " ");
    return ["address", "landmark", "city", "state", "pincode"]
      .every((key) => normalize(first[key]) === normalize(second[key]));
  }

  function startAddressForm(address = null) {
    setEditingAddressId(address?.id || null);
    const savedLabel = ["Home", "Work", "Other"].includes(address?.label) ? address.label : "Other";
    setAddressDraft({ ...EMPTY_ADDRESS, fullName: user?.fullName || "", mobile: user?.mobile || "", ...address, label: address ? savedLabel : "Home" });
    setAddressErrors({});
    setLocationError("");
  }

  function saveAddress(event) {
    event.preventDefault();
    const errors = {};
    if (!addressDraft.fullName.trim()) errors.fullName = "Enter the recipient's full name.";
    if (!/^\d{10}$/.test(addressDraft.mobile.replace(/\D/g, ""))) errors.mobile = "Enter a 10-digit phone number.";
    if (!addressDraft.address.trim()) errors.address = "Enter a house number and street.";
    if (!addressDraft.city.trim()) errors.city = "Enter a city.";
    if (!addressDraft.state.trim()) errors.state = "Enter a state.";
    if (!/^\d{6}$/.test(addressDraft.pincode.trim())) errors.pincode = "Enter a 6-digit pincode.";
    const hasLat = String(addressDraft.lat).trim() !== "";
    const hasLng = String(addressDraft.lng).trim() !== "";
    if (hasLat !== hasLng) errors.coordinates = "Enter both latitude and longitude, or leave both blank.";
    if (hasLat && hasLng && !hasCoordinates(addressDraft)) errors.coordinates = "Enter valid latitude and longitude.";
    setAddressErrors(errors);
    if (Object.keys(errors).length) return;
    const payload = {
      ...addressDraft,
      mobile: addressDraft.mobile.replace(/\D/g, ""),
      pincode: addressDraft.pincode.trim(),
      lat: hasLat ? Number(addressDraft.lat) : "",
      lng: hasLng ? Number(addressDraft.lng) : "",
    };
    if (editingAddressId) updateAddress(editingAddressId, payload);
    else addAddress(payload);
    setAddressDraft(null);
    setEditingAddressId(null);
  }

  function useCurrentLocation() {
    setLocationError("");
    if (!navigator.geolocation) {
      setLocationError("Location is not available in this browser. You can enter the address manually.");
      return;
    }
    setLocationLoading(true);
    navigator.geolocation.getCurrentPosition(async (position) => {
      const { latitude, longitude } = position.coords;
      setAddressDraft((current) => ({ ...current, lat: latitude, lng: longitude }));
      try {
        const params = new URLSearchParams({
          format: "jsonv2",
          lat: String(latitude),
          lon: String(longitude),
          addressdetails: "1",
        });
        const response = await fetch(`https://nominatim.openstreetmap.org/reverse?${params}`, {
          headers: { "Accept-Language": "en" },
          signal: AbortSignal.timeout(10000),
        });
        if (!response.ok) throw new Error(`Address lookup returned ${response.status}.`);
        const result = await response.json();
        const parts = result.address || {};
        const road = [parts.house_number, parts.road].filter(Boolean).join(" ");
        const locality = parts.neighbourhood || parts.suburb || parts.residential || parts.village || "";
        const city = parts.city || parts.town || parts.village || parts.county || "";
        setAddressDraft((current) => ({
          ...current,
          address: road || current.address,
          landmark: locality || current.landmark,
          city: city || current.city,
          state: parts.state || current.state,
          pincode: /^\d{6}$/.test(parts.postcode || "") ? parts.postcode : current.pincode,
        }));
      } catch (error) {
        console.error("Could not look up the current location address.", error);
        setLocationError("We saved your coordinates, but could not find the address. Please complete the fields manually.");
      } finally {
        setLocationLoading(false);
      }
    }, (error) => {
      setLocationLoading(false);
      if (error.code === 1) {
        setLocationError("Location permission was denied. Allow access or enter your address manually.");
      } else if (error.code === 3) {
        setLocationError("Location request timed out. Try again or enter your address manually.");
      } else {
        setLocationError("Your location is unavailable. Try again or enter your address manually.");
      }
    }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 });
  }

  async function saveProfile(event) {
    event.preventDefault();
    setProfileMessage("");
    if (profileName.trim().length < 2) {
      setProfileMessage("Enter your full name (at least 2 characters).");
      return;
    }
    if (!/^\d{10}$/.test(profilePhone.replace(/\D/g, ""))) {
      setProfileMessage("Enter a valid 10-digit phone number.");
      return;
    }
    const result = await updateProfile({ fullName: profileName.trim(), email: user.email, mobile: profilePhone });
    setProfileMessage(result?.ok ? "Profile changes saved." : result?.error || "Profile could not be saved.");
  }

  async function savePassword(event) {
    event.preventDefault();
    setPasswordMessage("");
    if (passwordDraft.next.length < 6) {
      setPasswordMessage("New password must be at least 6 characters.");
      return;
    }
    if (passwordDraft.next !== passwordDraft.confirm) {
      setPasswordMessage("New passwords do not match.");
      return;
    }
    const result = await changePassword({ currentPassword: passwordDraft.current, newPassword: passwordDraft.next });
    if (!result?.ok) {
      setPasswordMessage(result?.error || "Password could not be changed.");
      return;
    }
    setPasswordDraft({ current: "", next: "", confirm: "" });
    setPasswordMessage("Password updated successfully.");
  }

  function handleLogout() {
    logout();
    router.replace("/login");
  }

  if (!hydrated || !isAuthenticated || !user) {
    return (
      <div className="shop-page-frame account-dashboard">
        <Header />
        <main className="account-main">
          <div className="account-wrap">
            <section className="account-card account-guard" role="status">
              <span className="account-spinner" aria-hidden="true" />
              <h1>Checking your account…</h1>
              <p>You&apos;ll be redirected to sign in if you are not logged in.</p>
            </section>
          </div>
        </main>
        <Footer />
        <AccountStyles />
      </div>
    );
  }

  const navButtons = () => TABS.map((tab) => (
    <button
      key={tab.id}
      type="button"
      className={`account-tab${activeTab === tab.id ? " is-active" : ""}`}
      aria-label={`Open ${tab.label}`}
      aria-current={activeTab === tab.id ? "page" : undefined}
      onClick={() => setActiveTab(tab.id)}
    >
      {tab.label}
    </button>
  ));

  return (
    <div className="shop-page-frame account-dashboard">
      <Header />
      <main className="account-main">
        <div className="account-wrap">
          <div className="account-mobile-tabs" aria-label="Account sections">{navButtons()}</div>
          <div className="account-layout">
            <aside className="account-sidebar">
              <div className="account-identity">
                <span className="account-avatar" aria-hidden="true">{user.fullName.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase()}</span>
                <div><strong>{user.fullName}</strong><span>{user.email}</span></div>
              </div>
              <nav className="account-sidebar-tabs" aria-label="Account sections">{navButtons()}</nav>
              <div className="account-secondary-nav">
                <a href="/wishlist">Wishlist</a>
                <a href="/cart">Cart</a>
                <button type="button" className="account-logout" aria-label="Log out of Mitra Shop" onClick={handleLogout}>Logout</button>
              </div>
            </aside>

            <section className="account-content">
              {activeTab === "overview" && (
                <div className="account-section">
                  <header className="account-welcome">
                    <span className="account-eyebrow">YOUR MITRA SHOP ACCOUNT</span>
                    <h1>Welcome back, {user.fullName.split(" ")[0]}</h1>
                    <p>{user.email}{user.mobile ? ` · ${user.mobile}` : ""}</p>
                  </header>
                  <div className="account-stats">
                    <article className="account-card account-stat"><span>Total orders</span><strong>{actualOrders.length}</strong></article>
                    <article className="account-card account-stat"><span>Active orders</span><strong>{activeOrders}</strong></article>
                    <article className="account-card account-stat"><span>Saved addresses</span><strong>{addresses.length}</strong></article>
                  </div>
                  <section className="account-card">
                    <div className="account-card-heading">
                      <div><h2>Recent orders</h2><p>Your latest order activity</p></div>
                      <button type="button" className="account-text-link" aria-label="Show all orders" onClick={() => setActiveTab("orders")}>View all</button>
                    </div>
                    {actualOrders.length ? (
                      <div className="account-recent-list">
                        {actualOrders.slice(0, 3).map((order) => (
                          <article className="account-recent-row" key={order.orderId}>
                            <div><strong>#{order.orderId}</strong><span>{formatDate(order.createdAt)} · {order.items?.length || 0} item(s)</span></div>
                            <div className="account-recent-total"><span className={`account-status status-${orderStatus(order).toLowerCase().replace(/\s+/g, "-")}`}>{orderStatus(order)}</span><strong>{money(orderTotal(order))}</strong></div>
                          </article>
                        ))}
                      </div>
                    ) : <EmptyOrders />}
                  </section>
                  <section className="account-card">
                    <div className="account-card-heading"><div><h2>Default address</h2><p>Your preferred delivery location</p></div></div>
                    {defaultAddress ? (
                      <div className="account-default-address">
                        <AddressDetails address={defaultAddress} />
                        <button type="button" className="account-button account-button-secondary" aria-label="Manage saved addresses" onClick={() => setActiveTab("addresses")}>Manage addresses</button>
                      </div>
                    ) : (
                      <div className="account-empty"><p>No saved address yet.</p><button type="button" className="account-button" aria-label="Add a delivery address" onClick={() => { setActiveTab("addresses"); startAddressForm(); }}>Add address</button></div>
                    )}
                  </section>
                </div>
              )}

              {activeTab === "orders" && (
                <div className="account-section">
                  <header className="account-page-heading"><div><h1>My Orders</h1><p>Order details, delivery addresses and tracking updates.</p></div></header>
                  <div className="account-filters">
                    <label><span>Filter by status</span><select aria-label="Filter orders by status" value={orderStatusFilter} onChange={(event) => setOrderStatusFilter(event.target.value)}><option value="all">All statuses</option>{STATUS_OPTIONS.map((status) => <option value={status} key={status}>{status}</option>)}</select></label>
                    <label><span>Filter by address</span><select aria-label="Filter orders by saved address" value={orderAddressFilter} onChange={(event) => setOrderAddressFilter(event.target.value)}><option value="all">All addresses</option>{addresses.map((address) => <option value={address.id} key={address.id}>{address.label || address.address}, {address.city}</option>)}</select></label>
                  </div>
                  {!actualOrders.length ? <EmptyOrders /> : filteredOrders.length ? (
                    <div className="account-order-list">
                      {filteredOrders.map((order) => {
                        const status = orderStatus(order);
                        const shipping = order.shippingAddress || {};
                        const savedLocation = addresses.find((address) => sameAddress(address, shipping));
                        const shippingWithLocation = hasCoordinates(shipping)
                          ? shipping
                          : { ...shipping, lat: savedLocation?.lat, lng: savedLocation?.lng };
                        const payment = order.payment?.label || order.payment?.method || "Not specified";
                        return (
                          <article className="account-card account-order" key={order.orderId}>
                            <div className="account-order-heading">
                              <div><span className="account-eyebrow">ORDER ID</span><h2>#{order.orderId}</h2><span>Placed {formatDate(order.createdAt)}</span></div>
                              <div className="account-order-price"><span className={`account-status status-${status.toLowerCase().replace(/\s+/g, "-")}`}>{status}</span><strong>{money(orderTotal(order))}</strong></div>
                            </div>
                            <OrderTimeline status={status} />
                            <div className="account-order-items">
                              {(order.items || []).map((item, index) => (
                                <div className="account-order-item" key={`${item.id || item.name}-${index}`}>
                                  {item.image ? <img src={imageUrl(item.image)} alt={item.name || "Order item"} /> : <span className="account-product-placeholder" aria-hidden="true">MS</span>}
                                  <span className="account-item-name">{item.name || "Item"}</span>
                                  <span>Qty {item.quantity || 1}</span>
                                  <strong>{money(item.total ?? (item.price || 0) * (item.quantity || 1))}</strong>
                                </div>
                              ))}
                            </div>
                            <div className="account-order-bottom">
                              <div className="account-payment"><span>Payment method</span><strong>{payment}</strong></div>
                              <div className="account-delivery"><span>Delivery address</span><AddressDetails address={shippingWithLocation} /></div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  ) : <section className="account-card account-empty"><h2>No matching orders</h2><p>Try changing the status or delivery address filters.</p></section>}
                </div>
              )}

              {activeTab === "addresses" && (
                <div className="account-section">
                  <header className="account-page-heading">
                    <div><h1>Addresses and Location</h1><p>Manage saved delivery addresses and map locations.</p></div>
                    {!addressDraft && <button type="button" className="account-button" aria-label="Add a new address" onClick={() => startAddressForm()}>+ Add address</button>}
                  </header>
                  {addressDraft && (
                    <form className="account-card account-address-form" onSubmit={saveAddress} noValidate>
                      <div className="account-card-heading"><div><h2>{editingAddressId ? "Edit address" : "Add address"}</h2><p>Fields marked with * are required.</p></div></div>
                      <div className="account-form-grid">
                        <label className="account-field"><span>Label *</span><select value={addressDraft.label} onChange={(event) => setAddressDraft({ ...addressDraft, label: event.target.value })}><option>Home</option><option>Work</option><option>Other</option></select></label>
                        <FormField label="Full name *" value={addressDraft.fullName} onChange={(event) => setAddressDraft({ ...addressDraft, fullName: event.target.value })} error={addressErrors.fullName} autoComplete="name" />
                        <FormField label="Phone *" value={addressDraft.mobile} onChange={(event) => setAddressDraft({ ...addressDraft, mobile: event.target.value.replace(/\D/g, "").slice(0, 10) })} error={addressErrors.mobile} type="tel" inputMode="numeric" maxLength={10} autoComplete="tel" />
                        <FormField label="House / street *" value={addressDraft.address} onChange={(event) => setAddressDraft({ ...addressDraft, address: event.target.value })} error={addressErrors.address} autoComplete="street-address" />
                        <FormField label="Area" value={addressDraft.landmark} onChange={(event) => setAddressDraft({ ...addressDraft, landmark: event.target.value })} autoComplete="address-level3" />
                        <FormField label="City *" value={addressDraft.city} onChange={(event) => setAddressDraft({ ...addressDraft, city: event.target.value })} error={addressErrors.city} autoComplete="address-level2" />
                        <FormField label="State *" value={addressDraft.state} onChange={(event) => setAddressDraft({ ...addressDraft, state: event.target.value })} error={addressErrors.state} autoComplete="address-level1" />
                        <FormField label="Pincode *" value={addressDraft.pincode} onChange={(event) => setAddressDraft({ ...addressDraft, pincode: event.target.value.replace(/\D/g, "").slice(0, 6) })} error={addressErrors.pincode} inputMode="numeric" maxLength={6} autoComplete="postal-code" />
                        <FormField label="Latitude (optional)" value={addressDraft.lat} onChange={(event) => setAddressDraft({ ...addressDraft, lat: event.target.value })} type="number" step="any" />
                        <FormField label="Longitude (optional)" value={addressDraft.lng} onChange={(event) => setAddressDraft({ ...addressDraft, lng: event.target.value })} type="number" step="any" />
                      </div>
                      {addressErrors.coordinates && <p className="account-field-error">{addressErrors.coordinates}</p>}
                      <div className="account-location-tools">
                        <button type="button" className="account-button account-button-secondary" aria-label="Use my current location" disabled={locationLoading} onClick={useCurrentLocation}>
                          {locationLoading ? "Finding your location…" : "Use my current location"}
                        </button>
                        <span>Location access is requested only when you choose this option.</span>
                      </div>
                      {locationError && <p className="account-location-error" role="alert">{locationError}</p>}
                      {addressDraft.lat && addressDraft.lng && hasCoordinates(addressDraft) && <LocationMap address={addressDraft} />}
                      <div className="account-form-actions">
                        <button type="submit" className="account-button" aria-label={editingAddressId ? "Save address changes" : "Save new address"}>Save address</button>
                        <button type="button" className="account-button account-button-ghost" aria-label="Cancel address editing" onClick={() => { setAddressDraft(null); setEditingAddressId(null); }}>Cancel</button>
                      </div>
                    </form>
                  )}
                  {addresses.length ? (
                    <div className="account-address-list">
                      {addresses.map((address) => (
                        <article className="account-card account-saved-address" key={address.id}>
                          <div className="account-saved-address-heading"><div><span className="account-address-label">{address.label || "Address"}</span>{address.isDefault && <span className="account-default-badge">Default</span>}</div></div>
                          <AddressDetails address={address} />
                          <div className="account-address-actions">
                            <button type="button" className="account-button account-button-secondary" aria-label={`Edit ${address.label || "saved"} address`} onClick={() => startAddressForm(address)}>Edit</button>
                            {!address.isDefault && <button type="button" className="account-button account-button-secondary" aria-label={`Set ${address.label || "saved"} address as default`} onClick={() => setDefaultAddress(address.id)}>Set as default</button>}
                            <button type="button" className="account-button account-button-danger" aria-label={`Delete ${address.label || "saved"} address`} onClick={() => deleteAddress(address.id)}>Delete</button>
                          </div>
                        </article>
                      ))}
                    </div>
                  ) : !addressDraft && <section className="account-card account-empty"><h2>No saved addresses</h2><p>Add a delivery address or use your current location.</p><button type="button" className="account-button" aria-label="Add your first address" onClick={() => startAddressForm()}>Add address</button></section>}
                </div>
              )}

              {activeTab === "profile" && (
                <div className="account-section">
                  <header className="account-page-heading"><div><h1>Profile</h1><p>Keep your account contact details up to date.</p></div></header>
                  <form className="account-card account-address-form" onSubmit={saveProfile}>
                    <div className="account-form-grid">
                      <FormField label="Full name" value={profileName} onChange={(event) => setProfileName(event.target.value)} autoComplete="name" />
                      <label className="account-field"><span>Email (read-only)</span><input type="email" value={user.email} readOnly aria-readonly="true" /></label>
                      <FormField label="Phone" value={profilePhone} onChange={(event) => setProfilePhone(event.target.value.replace(/\D/g, "").slice(0, 10))} type="tel" inputMode="numeric" maxLength={10} autoComplete="tel" />
                    </div>
                    {profileMessage && <p className="account-form-message" role="status">{profileMessage}</p>}
                    <div className="account-form-actions"><button type="submit" className="account-button" aria-label="Save profile changes">Save changes</button></div>
                  </form>
                  <form className="account-card account-address-form" onSubmit={savePassword}>
                    <div className="account-card-heading"><div><h2>Change password</h2><p>Your account supports password updates.</p></div></div>
                    <div className="account-form-grid">
                      <FormField label="Current password" type="password" value={passwordDraft.current} onChange={(event) => setPasswordDraft({ ...passwordDraft, current: event.target.value })} autoComplete="current-password" />
                      <FormField label="New password" type="password" value={passwordDraft.next} onChange={(event) => setPasswordDraft({ ...passwordDraft, next: event.target.value })} autoComplete="new-password" />
                      <FormField label="Confirm new password" type="password" value={passwordDraft.confirm} onChange={(event) => setPasswordDraft({ ...passwordDraft, confirm: event.target.value })} autoComplete="new-password" />
                    </div>
                    {passwordMessage && <p className="account-form-message" role="status">{passwordMessage}</p>}
                    <div className="account-form-actions"><button type="submit" className="account-button" aria-label="Update account password">Update password</button></div>
                  </form>
                </div>
              )}
            </section>
          </div>
        </div>
      </main>
      <Footer />
      <AccountStyles />
    </div>
  );
}

function EmptyOrders() {
  return (
    <div className="account-empty">
      <span className="account-empty-icon" aria-hidden="true">□</span>
      <h2>No orders yet</h2>
      <p>Your orders will appear here after you complete checkout.</p>
      <a className="account-button" href="/landing-page-two#products">Start shopping</a>
    </div>
  );
}

function AccountStyles() {
  return (
    <style jsx global>{`
      .account-dashboard { --account-purple: #5b21b6; --account-ink: #211a31; color: var(--account-ink); }
      .account-main { flex: 1; padding: 36px 0 72px; background: #f8f6ff; }
      .account-wrap { width: min(1366px, calc(100% - 64px)); margin: 0 auto; }
      .account-layout { display: grid; grid-template-columns: 252px minmax(0, 1fr); gap: 24px; align-items: start; }
      .account-sidebar, .account-card { background: #fff; border: 1px solid #e8e2f2; border-radius: 12px; }
      .account-sidebar { padding: 18px; position: sticky; top: 96px; }
      .account-identity { display: flex; align-items: center; gap: 12px; padding: 4px 2px 18px; border-bottom: 1px solid #eee9f5; }
      .account-avatar { width: 44px; height: 44px; flex: 0 0 44px; border-radius: 50%; display: grid; place-items: center; color: #fff; font-weight: 800; background: linear-gradient(135deg,#7c3aed,#4c1d95); }
      .account-identity div { min-width: 0; display: grid; gap: 2px; }
      .account-identity strong, .account-identity span:not(.account-avatar) { overflow-wrap: anywhere; }
      .account-identity span:not(.account-avatar) { color: #70677f; font-size: 12px; }
      .account-sidebar-tabs { display: grid; gap: 5px; padding: 16px 0; }
      .account-tab { flex: 0 0 auto; padding: 10px 12px; border: 0; border-radius: 8px; background: transparent; color: #504660; text-align: left; cursor: pointer; font-weight: 600; }
      .account-tab:hover, .account-tab.is-active { color: #4c1d95; background: #f2ebff; }
      .account-secondary-nav { display: grid; gap: 5px; border-top: 1px solid #eee9f5; padding-top: 12px; }
      .account-secondary-nav a, .account-logout { padding: 9px 12px; border: 0; border-radius: 8px; background: none; text-align: left; font: inherit; color: #504660; cursor: pointer; }
      .account-secondary-nav a:hover, .account-logout:hover { color: #4c1d95; background: #f8f5ff; }
      .account-content { min-width: 0; }
      .account-section { display: grid; gap: 20px; min-width: 0; }
      .account-welcome { padding: 28px; border-radius: 12px; color: white; background: linear-gradient(120deg,#5b21b6,#7c3aed); }
      .account-eyebrow { color: #8d68c6; font-size: 11px; font-weight: 800; letter-spacing: .12em; }
      .account-welcome .account-eyebrow { color: #e3d5ff; }
      .account-welcome h1, .account-page-heading h1 { margin: 5px 0 4px; font-size: clamp(24px, 3vw, 32px); line-height: 1.2; }
      .account-welcome p, .account-page-heading p { margin: 0; color: #ede5fa; }
      .account-page-heading { display: flex; justify-content: space-between; align-items: center; gap: 14px; }
      .account-page-heading p { color: #70677f; margin-top: 5px; }
      .account-stats { display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); gap: 14px; }
      .account-stat { padding: 18px; display: grid; gap: 6px; }
      .account-stat span, .account-recent-row span, .account-order-heading span:not(.account-eyebrow), .account-payment span, .account-delivery > span { color: #746b81; font-size: 13px; }
      .account-stat strong { color: #4c1d95; font-size: 27px; }
      .account-card { padding: 20px; min-width: 0; }
      .account-card-heading { display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 16px; }
      .account-card-heading h2, .account-order-heading h2, .account-empty h2 { margin: 0; font-size: 18px; }
      .account-card-heading p { color: #746b81; margin: 3px 0 0; font-size: 13px; }
      .account-text-link { color: #5b21b6; font-weight: 700; border: 0; background: none; cursor: pointer; font: inherit; white-space: nowrap; }
      .account-text-link:hover { color: #3b0764; text-decoration: underline; }
      .account-recent-list { display: grid; }
      .account-recent-row { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 13px 0; border-top: 1px solid #f0edf5; }
      .account-recent-row > div { display: grid; gap: 5px; }
      .account-recent-row strong { overflow-wrap: anywhere; }
      .account-recent-total { justify-items: end; }
      .account-status { display: inline-flex; align-items: center; width: fit-content; padding: 4px 9px; border-radius: 999px; background: #f2ebff; color: #5b21b6; font-size: 12px; font-weight: 700; white-space: nowrap; }
      .status-delivered { color: #17653c; background: #e8f7ed; }
      .status-cancelled { color: #a32626; background: #fff0f0; }
      .status-shipped, .status-out-for-delivery { color: #8a4c00; background: #fff4df; }
      .account-default-address { display: flex; justify-content: space-between; align-items: flex-start; gap: 18px; }
      .account-address-details { min-width: 0; display: grid; justify-items: start; gap: 6px; }
      .account-address-details p { margin: 0; overflow-wrap: anywhere; }
      .account-coordinates { color: #746b81; font-size: 12px; }
      .account-map { width: min(100%, 440px); height: 190px; border: 1px solid #e8e2f2; border-radius: 9px; }
      .account-button { display: inline-flex; justify-content: center; align-items: center; min-height: 42px; padding: 10px 15px; border: 1px solid #5b21b6; border-radius: 8px; background: #5b21b6; color: #fff; font: inherit; font-weight: 700; text-align: center; cursor: pointer; }
      .account-button:hover:not(:disabled) { background: #4c1d95; }
      .account-button:disabled { opacity: .65; cursor: wait; }
      .account-button-secondary { background: white; color: #5b21b6; }
      .account-button-secondary:hover:not(:disabled) { background: #f6f1ff; }
      .account-button-ghost { background: transparent; color: #514762; border-color: #ddd5e8; }
      .account-button-danger { background: #fff; color: #b42318; border-color: #f0c5c2; }
      .account-button-danger:hover:not(:disabled) { background: #fff4f3; }
      .account-filters { display: flex; flex-wrap: wrap; gap: 12px; }
      .account-filters label { display: grid; gap: 5px; min-width: 210px; color: #514762; font-size: 13px; font-weight: 600; }
      .account-filters select, .account-field input, .account-field select { width: 100%; min-width: 0; min-height: 42px; padding: 9px 11px; border: 1px solid #dcd5e7; border-radius: 8px; color: #211a31; background: #fff; }
      .account-order-list, .account-address-list { display: grid; gap: 16px; min-width: 0; }
      .account-order { display: grid; gap: 18px; }
      .account-order-heading { display: flex; justify-content: space-between; gap: 15px; padding-bottom: 15px; border-bottom: 1px solid #eee9f5; }
      .account-order-heading > div:first-child { min-width: 0; display: grid; justify-items: start; gap: 4px; }
      .account-order-price { display: grid; align-content: start; justify-items: end; gap: 8px; }
      .account-order-price strong { font-size: 18px; }
      .account-timeline { display: flex; justify-content: space-between; gap: 7px; list-style: none; padding: 0; margin: 0; }
      .account-timeline li { position: relative; z-index: 0; display: grid; justify-items: center; gap: 7px; flex: 1; color: #8b8495; font-size: 11px; text-align: center; }
      .account-timeline li:not(:last-child)::after { content: ""; height: 2px; background: #e5dfed; position: absolute; z-index: -1; top: 13px; left: calc(50% + 15px); right: calc(-50% + 15px); }
      .account-timeline li.is-complete:not(:last-child)::after { background: #8b5bd1; }
      .account-timeline li.is-complete { color: #4c1d95; }
      .account-timeline-dot { width: 27px; height: 27px; display: grid; place-items: center; border: 2px solid #ded8e8; border-radius: 50%; background: #fff; font-size: 11px; }
      .account-timeline .is-complete .account-timeline-dot { border-color: #6d35bd; background: #6d35bd; color: white; }
      .account-timeline .account-cancelled-step { flex: 0 0 auto; color: #a32626; font-weight: 700; }
      .account-order-items { display: grid; gap: 9px; }
      .account-order-item { display: grid; grid-template-columns: 45px minmax(0,1fr) auto auto; align-items: center; gap: 10px; min-width: 0; }
      .account-order-item img, .account-product-placeholder { width: 45px; height: 45px; border-radius: 7px; object-fit: cover; background: #f2ebff; }
      .account-product-placeholder { display: grid; place-items: center; color: #5b21b6; font-weight: 800; }
      .account-item-name { overflow-wrap: anywhere; }
      .account-order-item > span:not(.account-item-name) { color: #746b81; font-size: 13px; }
      .account-order-bottom { display: grid; grid-template-columns: minmax(140px,.7fr) minmax(0,1.3fr); gap: 18px; border-top: 1px solid #eee9f5; padding-top: 16px; }
      .account-payment, .account-delivery { display: grid; align-content: start; justify-items: start; gap: 8px; min-width: 0; }
      .account-address-label, .account-default-badge { display: inline-flex; padding: 4px 9px; border-radius: 999px; background: #f2ebff; color: #5b21b6; font-size: 12px; font-weight: 700; }
      .account-default-badge { margin-left: 7px; color: #17653c; background: #e8f7ed; }
      .account-address-form { display: grid; gap: 16px; }
      .account-form-grid { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 14px; }
      .account-field { display: grid; align-content: start; gap: 6px; min-width: 0; color: #514762; font-size: 13px; font-weight: 600; }
      .account-field input[readonly] { background: #f8f6fb; color: #70677f; }
      .account-field-error, .account-location-error { color: #b42318; font-size: 12px; }
      .account-field input[aria-invalid="true"] { border-color: #c33b35; }
      .account-location-tools { display: flex; align-items: center; flex-wrap: wrap; gap: 12px; }
      .account-location-tools > span { color: #746b81; font-size: 12px; }
      .account-form-actions, .account-address-actions { display: flex; flex-wrap: wrap; gap: 9px; }
      .account-saved-address { display: grid; gap: 14px; }
      .account-saved-address-heading > div { display: flex; align-items: center; }
      .account-address-actions { border-top: 1px solid #eee9f5; padding-top: 14px; }
      .account-empty { display: grid; justify-items: center; gap: 9px; padding: 26px 18px; text-align: center; }
      .account-empty h2, .account-empty p { margin: 0; }
      .account-empty p { color: #746b81; }
      .account-empty-icon { display: grid; place-items: center; width: 42px; height: 42px; color: #5b21b6; background: #f2ebff; border-radius: 50%; }
      .account-form-message { color: #4c1d95; margin: 0; }
      .account-mobile-tabs { display: none; }
      .account-guard { min-height: 190px; display: grid; justify-items: center; align-content: center; text-align: center; }
      .account-guard h1 { font-size: 20px; margin: 12px 0 3px; }
      .account-guard p { color: #746b81; margin: 0; }
      .account-spinner { width: 27px; height: 27px; border: 3px solid #e7dcf8; border-top-color: #5b21b6; border-radius: 50%; animation: account-spin .8s linear infinite; }
      @keyframes account-spin { to { transform: rotate(360deg); } }
      .account-dashboard button:focus-visible, .account-dashboard a:focus-visible, .account-dashboard input:focus-visible, .account-dashboard select:focus-visible { outline: 3px solid #b69be3; outline-offset: 3px; }
      @media (max-width: 900px) {
        .account-wrap { width: min(100% - 40px, 720px); }
        .account-layout { grid-template-columns: 1fr; }
        .account-sidebar { display: none; }
        .account-mobile-tabs { display: flex; gap: 5px; overflow-x: auto; overscroll-behavior-x: contain; margin-bottom: 15px; padding: 5px 1px 9px; scrollbar-width: thin; }
        .account-mobile-tabs .account-tab { border: 1px solid #e8e2f2; background: white; }
        .account-mobile-tabs .account-tab.is-active { background: #f2ebff; border-color: #d7c6f2; }
      }
      @media (max-width: 560px) {
        .account-main { padding: 22px 0 44px; }
        .account-wrap { width: calc(100% - 32px); }
        .account-section { gap: 14px; }
        .account-welcome, .account-card { padding: 17px; }
        .account-stats { gap: 8px; }
        .account-stat { padding: 12px 10px; }
        .account-stat span { font-size: 11px; }
        .account-stat strong { font-size: 22px; }
        .account-page-heading { align-items: flex-start; flex-direction: column; }
        .account-filters, .account-filters label { width: 100%; }
        .account-order { padding: 15px; }
        .account-order-bottom { grid-template-columns: 1fr; }
        .account-form-grid { grid-template-columns: minmax(0,1fr); }
        .account-default-address { flex-direction: column; }
        .account-timeline { gap: 2px; }
        .account-timeline li { font-size: 9px; }
        .account-timeline li:not(:last-child)::after { left: calc(50% + 13px); right: calc(-50% + 13px); }
        .account-order-item { grid-template-columns: 40px minmax(0,1fr) auto; gap: 8px; }
        .account-order-item img, .account-product-placeholder { width: 40px; height: 40px; }
        .account-order-item > span:not(.account-item-name) { grid-column: 2; }
        .account-order-item > strong { grid-column: 3; grid-row: 1 / span 2; }
        .account-map { height: 170px; }
      }
      @media (max-width: 390px) {
        .account-wrap { width: calc(100% - 28px); }
        .account-recent-row { align-items: flex-start; }
        .account-order-heading { flex-wrap: wrap; }
        .account-order-price { justify-items: start; }
        .account-address-actions .account-button { flex: 1 1 auto; }
      }
    `}</style>
  );
}
