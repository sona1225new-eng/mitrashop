"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Header, Footer } from "./LandingPageTwo.jsx";
import { useAuth } from "./AuthStore.jsx";
import { productImageUrl } from "./StorefrontData.jsx";

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "orders", label: "My Orders" },
  { id: "notifications", label: "Notifications" },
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

function orderBadge(order) {
  if (orderStatus(order) === "Cancelled") return "Cancelled";
  const latestRequest = [...(order?.orderRequests || [])]
    .sort((first, second) => new Date(second.createdAt || 0) - new Date(first.createdAt || 0))[0];
  if (!latestRequest) return orderStatus(order);
  if (latestRequest.type === "cancel") return "Cancelled";
  if (latestRequest.type === "return") {
    return latestRequest.status === "Requested" ? "Return requested"
      : latestRequest.status === "Approved" ? "Return approved"
        : latestRequest.status === "Rejected" ? "Return rejected"
          : latestRequest.status === "Picked up" ? "Return picked up" : "Refunded";
  }
  return latestRequest.status === "Requested" ? "Exchange requested"
    : latestRequest.status === "Approved" ? "Exchange approved"
      : latestRequest.status === "Rejected" ? "Exchange rejected"
        : latestRequest.status === "Picked up" ? "Exchange picked up" : "New item shipped";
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

const REQUEST_REASONS = {
  cancel: ["Ordered by mistake", "Found a better price", "Delivery too slow", "Other"],
  return: ["Damaged", "Wrong item", "Not as described", "Not working", "Other"],
  exchange: ["Changed my mind", "Need another variant", "Product unsuitable", "Other"],
};

function OrderCancellation({ order, onOrderUpdated }) {
  const [isOpen, setIsOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const canCancel = order._id && ["Placed", "Packed"].includes(order.status);

  async function confirmCancellation(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const response = await fetch(`/api/orders/${order._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not cancel your order.");
      onOrderUpdated(result.item);
      setIsOpen(false);
      setSuccess(true);
    } catch (requestError) {
      setError(requestError.message || "Could not cancel your order.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      {canCancel && (
        <button className="account-button account-button-danger account-cancel-order-button" type="button" onClick={() => { setReason(""); setError(""); setIsOpen(true); }}>
          Cancel order
        </button>
      )}
      {success && <p className="account-cancellation-success" role="status">Your order has been cancelled.</p>}
      {isOpen && (
        <div className="account-request-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && !submitting && setIsOpen(false)}>
          <section className="account-request-modal" role="dialog" aria-modal="true" aria-labelledby={`account-cancel-heading-${order._id}`}>
            <div className="account-request-modal-heading">
              <div><span className="account-eyebrow">ORDER #{order.orderId}</span><h2 id={`account-cancel-heading-${order._id}`}>Cancel order</h2></div>
              <button type="button" className="account-request-close" onClick={() => setIsOpen(false)} aria-label="Close" disabled={submitting}>×</button>
            </div>
            <form onSubmit={confirmCancellation} className="account-request-form">
              <label className="account-field">
                <span>Reason</span>
                <select value={reason} onChange={(event) => setReason(event.target.value)} required>
                  <option value="">Choose a reason</option>
                  {REQUEST_REASONS.cancel.map((option) => <option key={option}>{option}</option>)}
                </select>
              </label>
              {error && <p className="account-request-error" role="alert">{error}</p>}
              <div className="account-request-modal-actions">
                <button type="button" className="account-button account-button-ghost" onClick={() => setIsOpen(false)} disabled={submitting}>Keep order</button>
                <button type="submit" className="account-button account-button-danger" disabled={submitting}>{submitting ? "Cancelling…" : "Confirm cancellation"}</button>
              </div>
            </form>
          </section>
        </div>
      )}
    </>
  );
}

function RequestTimeline({ request }) {
  if (request.type === "cancel") return null;
  const steps = request.type === "return"
    ? ["Requested", "Approved", "Picked up", "Refunded"]
    : ["Requested", "Approved", "Picked up", "New item shipped"];
  const currentStep = steps.indexOf(request.status);
  return (
    <ol className={`account-request-timeline${request.status === "Rejected" ? " is-rejected" : ""}`}>
      {steps.map((step, index) => (
        <li className={index <= currentStep ? "is-complete" : ""} key={step}>
          <span aria-hidden="true">{index < currentStep ? "✓" : index + 1}</span>{step}
        </li>
      ))}
      {request.status === "Rejected" && <li className="is-rejected">Rejected</li>}
    </ol>
  );
}

function OrderActions({ order, onOrderUpdated }) {
  const [selectedIndexes, setSelectedIndexes] = useState([]);
  const [activeRequest, setActiveRequest] = useState("");
  const [reason, setReason] = useState("");
  const [comment, setComment] = useState("");
  const [refundMethod, setRefundMethod] = useState("original");
  const [exchangeOption, setExchangeOption] = useState("same-product");
  const [requestedVariant, setRequestedVariant] = useState("");
  const [photos, setPhotos] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  const status = orderStatus(order);
  const items = order.items || [];
  const deliveredEvent = [...(order.statusHistory || [])].reverse().find((event) => event.status === "Delivered");
  const deliveredAt = new Date(deliveredEvent?.at || order.updatedAt || order.createdAt).getTime();
  const returnWindowOpen = Number.isFinite(deliveredAt)
    && Date.now() - deliveredAt <= 7 * 24 * 60 * 60 * 1000
    && Date.now() >= deliveredAt;
  const canExchange = status === "Delivered" && returnWindowOpen;
  const requestedIndexes = new Set([
    ...(order.requestedItemIndexes || []),
    ...(order.orderRequests || []).flatMap((request) => (request.items || []).map((item) => item.index)),
  ]);
  const eligibleIndexes = items.map((_, index) => index).filter((index) => !requestedIndexes.has(index));
  const selectedEligible = selectedIndexes.filter((index) => eligibleIndexes.includes(index));

  function toggleItem(index) {
    setSelectedIndexes((current) => current.includes(index)
      ? current.filter((value) => value !== index)
      : [...current, index].sort((first, second) => first - second));
  }

  function openRequest(type) {
    setActiveRequest(type);
    setReason("");
    setComment("");
    setPhotos([]);
    setRefundMethod("original");
    setExchangeOption("same-product");
    setRequestedVariant("");
    setError("");
  }

  async function uploadPhotoFiles(event) {
    const files = Array.from(event.target.files || []);
    event.target.value = "";
    if (photos.length + files.length > 3) {
      setError("You can upload up to 3 photos.");
      return;
    }
    if (files.some((file) => !["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024)) {
      setError("Choose JPG, PNG, or WebP images up to 5 MB each.");
      return;
    }
    setUploading(true);
    setError("");
    try {
      const uploaded = [];
      for (const file of files) {
        const payload = new FormData();
        payload.append("photo", file);
        payload.append("orderId", order._id);
        const uploadResponse = await fetch("/api/customer/order-request-photos", {
          method: "POST",
          body: payload,
        });
        const upload = await uploadResponse.json();
        if (!uploadResponse.ok || !upload.photo) {
          throw new Error(upload.error || "Photo upload failed.");
        }
        uploaded.push(upload.photo);
      }
      setPhotos((current) => [...current, ...uploaded]);
    } catch (uploadError) {
      setError(uploadError.message || "Photo upload failed.");
    } finally {
      setUploading(false);
    }
  }

  async function submitRequest(event) {
    event.preventDefault();
    setError("");
    if (!selectedEligible.length) {
      setError("Select at least one item.");
      return;
    }
    setSubmitting(true);
    try {
      const response = await fetch(`/api/orders/${order._id}/requests`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: activeRequest,
          itemIndexes: selectedEligible,
          reason,
          comment,
          photos,
          refundMethod,
          exchangeOption,
          requestedVariant,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not submit your request.");
      onOrderUpdated(result.item);
      setSelectedIndexes([]);
      setActiveRequest("");
    } catch (requestError) {
      setError(requestError.message || "Could not submit your request.");
    } finally {
      setSubmitting(false);
    }
  }

  const visibleActions = Boolean(order._id && canExchange);
  return (
    <>
      <div className="account-order-items">
        {items.map((item, index) => (
          <div className={`account-order-item${visibleActions ? " is-selectable" : ""}`} key={`${item.id || item.name}-${index}`}>
            {visibleActions && (
              <input
                type="checkbox"
                aria-label={`Select ${item.name || "item"} for order action`}
                checked={selectedIndexes.includes(index)}
                disabled={!eligibleIndexes.includes(index)}
                onChange={() => toggleItem(index)}
              />
            )}
            {item.image ? <img src={imageUrl(item.image)} alt={item.name || "Order item"} /> : <span className="account-product-placeholder" aria-hidden="true">MS</span>}
            <span className="account-item-name">{item.name || "Item"}{item.kitOptionName && <small>{item.kitOptionName}</small>}{!eligibleIndexes.includes(index) && <small className="account-item-requested">Request already submitted</small>}</span>
            <span>Qty {item.quantity || 1}</span>
            <strong>{money(item.total ?? (item.price || 0) * (item.quantity || 1))}</strong>
          </div>
        ))}
      </div>
      {visibleActions && (
        <section className="account-order-request-tools" aria-label="Order actions">
          <div className="account-order-request-heading">
            <strong>Select item(s) for an order action</strong>
            <button type="button" className="account-text-link" onClick={() => {
              const next = selectedEligible.length === eligibleIndexes.length ? [] : eligibleIndexes;
              setSelectedIndexes(next);
            }} disabled={!eligibleIndexes.length}>
              {eligibleIndexes.length && selectedEligible.length === eligibleIndexes.length ? "Clear selection" : "Select all"}
            </button>
          </div>
          <div className="account-order-action-buttons">
            {status === "Delivered" && returnWindowOpen && (
              <>
                <button className="account-button" type="button" disabled={!selectedEligible.length} onClick={() => openRequest("return")}>Return</button>
                <button className="account-button account-button-secondary" type="button" disabled={!selectedEligible.length} onClick={() => openRequest("exchange")}>Exchange</button>
              </>
            )}
          </div>
        </section>
      )}
      {order._id && ["Shipped", "Out for delivery"].includes(status) && <a className="account-button account-button-secondary account-track-order" href={`#order-tracking-${order._id}`}>Track order</a>}
      {order._id && status === "Delivered" && !returnWindowOpen && (
        <div className="account-order-request-tools">
          <div className="account-order-action-buttons">
            <button className="account-button" type="button" disabled>Return</button>
            <button className="account-button account-button-secondary" type="button" disabled>Exchange</button>
          </div>
          <p className="account-window-closed" role="status">Return window closed</p>
        </div>
      )}
      {activeRequest && (
        <div className="account-request-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && !submitting && setActiveRequest("")}>
          <section className="account-request-modal" role="dialog" aria-modal="true" aria-labelledby="account-request-heading">
            <div className="account-request-modal-heading">
              <div><span className="account-eyebrow">ORDER #{order.orderId}</span><h2 id="account-request-heading">{activeRequest === "cancel" ? "Cancel order" : activeRequest === "return" ? "Request a return" : "Request an exchange"}</h2></div>
              <button type="button" className="account-request-close" onClick={() => setActiveRequest("")} aria-label="Close" disabled={submitting}>×</button>
            </div>
            <form onSubmit={submitRequest} className="account-request-form">
              <fieldset className="account-request-items-field">
                <legend>Select item(s)</legend>
                {items.map((item, index) => (
                  <label className="account-request-item" key={`${item.id || item.name}-${index}`}>
                    <input type="checkbox" checked={selectedIndexes.includes(index)} disabled={!eligibleIndexes.includes(index)} onChange={() => toggleItem(index)} />
                    <span>{item.name || "Item"} · Qty {item.quantity || 1}</span>
                    {!eligibleIndexes.includes(index) && <small>Request already submitted</small>}
                  </label>
                ))}
              </fieldset>
              <label className="account-field">
                <span>Reason</span>
                <select value={reason} onChange={(event) => setReason(event.target.value)} required>
                  <option value="">Choose a reason</option>
                  {REQUEST_REASONS[activeRequest].map((option) => <option key={option}>{option}</option>)}
                </select>
              </label>
              {activeRequest === "return" && (
                <>
                  <label className="account-field"><span>Refund method</span><select value={refundMethod} onChange={(event) => setRefundMethod(event.target.value)}><option value="original">Original payment</option><option value="store-credit">Store credit</option></select></label>
                  <label className="account-field"><span>Comment (optional)</span><textarea rows={3} maxLength={1000} value={comment} onChange={(event) => setComment(event.target.value)} /></label>
                  <label className="account-field"><span>Photos (up to 3)</span><input type="file" accept="image/*" multiple disabled={uploading || photos.length >= 3} onChange={uploadPhotoFiles} /></label>
                  {photos.length > 0 && <ul className="account-request-photos">{photos.map((photo, index) => <li key={photo}><a href={photo} target="_blank" rel="noreferrer">Photo {index + 1}</a><button type="button" onClick={() => setPhotos((current) => current.filter((value) => value !== photo))}>Remove</button></li>)}</ul>}
                </>
              )}
              {activeRequest === "exchange" && (
                <>
                  <label className="account-field"><span>What would you like?</span><select value={exchangeOption} onChange={(event) => setExchangeOption(event.target.value)}><option value="same-product">Same product</option><option value="different-variant">Different variant</option></select></label>
                  {exchangeOption === "different-variant" && <label className="account-field"><span>Variant you need</span><input value={requestedVariant} onChange={(event) => setRequestedVariant(event.target.value)} maxLength={120} required /></label>}
                  <label className="account-field"><span>Comment (optional)</span><textarea rows={3} maxLength={1000} value={comment} onChange={(event) => setComment(event.target.value)} /></label>
                </>
              )}
              {error && <p className="account-request-error" role="alert">{error}</p>}
              <div className="account-request-modal-actions">
                <button type="button" className="account-button account-button-ghost" onClick={() => setActiveRequest("")} disabled={submitting}>Back</button>
                <button type="submit" className="account-button" disabled={submitting || uploading}>{uploading ? "Uploading photos…" : submitting ? "Submitting…" : activeRequest === "cancel" ? "Confirm cancellation" : activeRequest === "return" ? "Submit return request" : "Submit exchange request"}</button>
              </div>
            </form>
          </section>
        </div>
      )}
    </>
  );
}

function OrderRequestDetails({ order }) {
  if (!order.orderRequests?.length) return null;
  return (
    <section className="account-order-requests" aria-label="Order requests">
      {order.orderRequests.map((request) => {
        const status = request.type === "cancel" ? "Cancelled"
          : request.type === "return" && request.status === "Requested" ? "Return requested"
            : request.type === "exchange" && request.status === "Requested" ? "Exchange requested"
              : request.status;
        const refundMessage = request.type !== "cancel" ? ""
          : String(order.payment?.method || "").toLowerCase() === "cod" ? "No payment to refund" : "Refund in 5-7 days";
        return (
          <article className="account-order-request" key={request._id || `${request.type}-${request.createdAt}`}>
            <div className="account-order-request-heading">
              <strong>{request.type === "cancel" ? "Cancellation" : request.type === "return" ? "Return" : "Exchange"} request</strong>
              <span className={`account-status status-${status.toLowerCase().replace(/\s+/g, "-")}`}>{status}</span>
            </div>
            <p><strong>Items:</strong> {(request.items || []).map((item) => item.name).join(", ")}</p>
            <p><strong>Reason:</strong> {request.reason}</p>
            {request.comment && <p><strong>Comment:</strong> {request.comment}</p>}
            {request.refundMethod && <p><strong>Refund method:</strong> {request.refundMethod === "original" ? "Original payment" : "Store credit"}</p>}
            {request.exchangeOption && <p><strong>Exchange:</strong> {request.exchangeOption === "same-product" ? "Same product" : `Different variant${request.requestedVariant ? ` — ${request.requestedVariant}` : ""}`}</p>}
            {refundMessage && <p className="account-request-resolution">{refundMessage}</p>}
            {request.photos?.length > 0 && <div className="account-request-photo-links">{request.photos.map((photo, index) => <a href={photo} target="_blank" rel="noreferrer" key={photo}>Photo {index + 1}</a>)}</div>}
            <RequestTimeline request={request} />
          </article>
        );
      })}
    </section>
  );
}

export default function CustomerDashboard() {
  const router = useRouter();
  const {
    user,
    hydrated,
    isAuthenticated,
    authError,
    addresses,
    addressesLoading,
    addressesError,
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
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [ordersError, setOrdersError] = useState("");
  const [notifications, setNotifications] = useState([]);
  const [notificationsLoading, setNotificationsLoading] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const requestedTab = new URLSearchParams(window.location.search).get("tab");
    if (requestedTab && TABS.some((t) => t.id === requestedTab)) {
      setActiveTab(requestedTab);
    }
  }, []);

  useEffect(() => {
    if (!hydrated || !isAuthenticated) return undefined;
    let active = true;
    const loadNotifs = () => {
      setNotificationsLoading((prev) => prev && notifications.length === 0);
      fetch("/api/notifications", { cache: "no-store" })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (active && data) setNotifications(Array.isArray(data.items) ? data.items : []);
        })
        .catch(() => {})
        .finally(() => { if (active) setNotificationsLoading(false); });
    };
    setNotificationsLoading(true);
    loadNotifs();
    const timer = window.setInterval(loadNotifs, 30000);
    return () => { active = false; window.clearInterval(timer); };
  }, [hydrated, isAuthenticated]);

  async function markNotificationRead(id) {
    try {
      const res = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(id ? { id } : { markAll: true }),
      });
      if (res.ok) {
        setNotifications((items) => items.map((item) => (!id || item._id === id ? { ...item, isRead: true } : item)));
      }
    } catch {}
  }
  const [addressError, setAddressError] = useState("");

  useEffect(() => {
    if (hydrated && !authError && !isAuthenticated) router.replace("/login?redirect=/account");
  }, [hydrated, authError, isAuthenticated, router]);

  useEffect(() => {
    if (user) {
      setProfileName(user.fullName || "");
      setProfilePhone(user.mobile || "");
    }
  }, [user]);

  useEffect(() => {
    if (!hydrated || !isAuthenticated) return;
    let active = true;
    const loadOrders = async () => {
      try {
        const response = await fetch("/api/orders", { cache: "no-store" });
        const result = await response.json();
        if (!response.ok) {
          if (response.status === 401) router.replace("/login?redirect=/account");
          throw new Error(result.error || "Could not load your orders.");
        }
        if (!Array.isArray(result.items)) throw new Error("The customer-order response was invalid.");
        if (active) {
          setDatabaseOrders(result.items);
          setOrdersError("");
        }
      } catch (error) {
        console.error("Could not load customer orders from the database:", error);
        if (active) {
          setDatabaseOrders([]);
          setOrdersError(error.message || "Could not load your orders.");
        }
      } finally {
        if (active) setOrdersLoading(false);
      }
    };
    loadOrders();
    window.addEventListener("focus", loadOrders);
    const interval = window.setInterval(loadOrders, 30000);
    return () => {
      active = false;
      window.removeEventListener("focus", loadOrders);
      window.clearInterval(interval);
    };
  }, [hydrated, isAuthenticated, router, user?.id]);

  const actualOrders = useMemo(
    () => (databaseOrders || [])
      .slice()
      .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()),
    [databaseOrders],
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

  function updateOrder(updatedOrder) {
    setDatabaseOrders((current) => {
      const source = current || [];
      return source.some((order) => order._id === updatedOrder._id)
        ? source.map((order) => order._id === updatedOrder._id ? updatedOrder : order)
        : [updatedOrder, ...source];
    });
  }

  function startAddressForm(address = null) {
    setAddressError("");
    setEditingAddressId(address?.id || null);
    const savedLabel = ["Home", "Work", "Other"].includes(address?.label) ? address.label : "Other";
    setAddressDraft({ ...EMPTY_ADDRESS, fullName: user?.fullName || "", mobile: user?.mobile || "", ...address, label: address ? savedLabel : "Home" });
    setAddressErrors({});
    setLocationError("");
  }

  async function saveAddress(event) {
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
    try {
      if (editingAddressId) await updateAddress(editingAddressId, payload);
      else await addAddress(payload);
      setAddressDraft(null);
      setEditingAddressId(null);
      setAddressError("");
    } catch (error) {
      setAddressError(error.message || "Could not save the address.");
    }
  }

  async function removeAddress(id) {
    setAddressError("");
    try {
      await deleteAddress(id);
    } catch (error) {
      setAddressError(error.message || "Could not delete the address.");
    }
  }

  async function makeDefaultAddress(id) {
    setAddressError("");
    try {
      await setDefaultAddress(id);
    } catch (error) {
      setAddressError(error.message || "Could not update the default address.");
    }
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

  async function handleLogout() {
    try {
      await logout();
      router.replace("/login");
    } catch (error) {
      console.error("Could not log out of the customer account:", error);
      setProfileMessage(error.message || "Could not log out. Please try again.");
    }
  }

  if (!hydrated || authError || !isAuthenticated || !user) {
    return (
      <div className="shop-page-frame account-dashboard">
        <Header />
        <main className="account-main">
          <div className="account-wrap">
            <section className="account-card account-guard" role="status">
              <span className="account-spinner" aria-hidden="true" />
              <h1>Checking your account…</h1>
              <p>{authError || "You'll be redirected to sign in if you are not logged in."}</p>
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
                <span className="account-avatar" aria-hidden="true">
                  {user.profilePhotoUrl
                    ? <img src={user.profilePhotoUrl} alt="" referrerPolicy="no-referrer" />
                    : user.fullName.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase()}
                </span>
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
                    <article className="account-card account-stat"><span>Total orders</span><strong>{ordersLoading || ordersError ? "—" : actualOrders.length}</strong></article>
                    <article className="account-card account-stat"><span>Active orders</span><strong>{ordersLoading || ordersError ? "—" : activeOrders}</strong></article>
                    <article className="account-card account-stat"><span>Saved addresses</span><strong>{addressesLoading || addressesError ? "—" : addresses.length}</strong></article>
                  </div>
                  <section className="account-card">
                    <div className="account-card-heading">
                      <div><h2>Recent orders</h2><p>Your latest order activity</p></div>
                      <button type="button" className="account-text-link" aria-label="Show all orders" onClick={() => setActiveTab("orders")}>View all</button>
                    </div>
                    {ordersLoading ? <p>Loading your orders…</p> : ordersError ? <p role="alert">{ordersError}</p> : actualOrders.length ? (
                      <div className="account-recent-list">
                        {actualOrders.slice(0, 3).map((order) => (
                          <article className="account-recent-row" key={order.orderId}>
                            <div><strong>#{order.orderId}</strong><span>{formatDate(order.createdAt)} · {order.items?.length || 0} item(s)</span></div>
                            <div className="account-recent-total"><span className={`account-status status-${orderBadge(order).toLowerCase().replace(/\s+/g, "-")}`}>{orderBadge(order)}</span><strong>{money(orderTotal(order))}</strong></div>
                          </article>
                        ))}
                      </div>
                    ) : <EmptyOrders />}
                  </section>
                  <section className="account-card">
                    <div className="account-card-heading"><div><h2>Default address</h2><p>Your preferred delivery location</p></div></div>
                    {addressesLoading ? <p>Loading saved addresses…</p> : addressesError ? <p role="alert">{addressesError}</p> : defaultAddress ? (
                      <div className="account-default-address">
                        <AddressDetails address={defaultAddress} />
                        <button type="button" className="account-button account-button-secondary" aria-label="Manage saved addresses" onClick={() => setActiveTab("addresses")}>Manage addresses</button>
                      </div>
                    ) : (
                      <div className="account-empty"><h2>No saved addresses</h2><button type="button" className="account-button" aria-label="Add a delivery address" onClick={() => { setActiveTab("addresses"); startAddressForm(); }}>Add address</button></div>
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
                  {ordersLoading ? <section className="account-card account-empty"><p>Loading your orders…</p></section> : ordersError ? <section className="account-card account-empty" role="alert"><p>{ordersError}</p></section> : !actualOrders.length ? <EmptyOrders /> : filteredOrders.length ? (
                    <div className="account-order-list">
                      {filteredOrders.map((order) => {
                        const status = orderStatus(order);
                        const shipping = order.shippingAddress || {};
                        const savedLocation = addresses.find((address) => sameAddress(address, shipping));
                        const shippingWithLocation = hasCoordinates(shipping)
                          ? shipping
                          : { ...shipping, lat: savedLocation?.lat, lng: savedLocation?.lng };
                        const payment = order.payment?.label || order.payment?.method || "Not specified";
                        const cancellationEvent = [...(order.statusHistory || [])].reverse().find((event) => event.status === "Cancelled");
                        const cancelledAt = order.cancelledAt || cancellationEvent?.at || order.updatedAt || order.createdAt;
                        const refundMessage = String(order.payment?.method || "").toLowerCase() === "cod"
                          ? "No payment to refund"
                          : "Refund in 5-7 days";
                        return (
                          <article className="account-card account-order" key={order.orderId}>
                            <div className="account-order-heading">
                              <div><span className="account-eyebrow">ORDER ID</span><h2>#{order.orderId}</h2><span>Placed {formatDate(order.createdAt)}</span></div>
                              <div className="account-order-price">
                                <div className="account-order-status-actions">
                                  <span className={`account-status status-${orderBadge(order).toLowerCase().replace(/\s+/g, "-")}`}>{orderBadge(order)}</span>
                                  <OrderCancellation order={order} onOrderUpdated={updateOrder} />
                                </div>
                                <strong>{money(orderTotal(order))}</strong>
                              </div>
                            </div>
                            {status === "Cancelled" ? (
                              <div className="account-cancellation-details">
                                <p>Order cancelled on {formatDate(cancelledAt)}</p>
                                <p>{refundMessage}</p>
                              </div>
                            ) : <div id={`order-tracking-${order._id}`}><OrderTimeline status={status} /></div>}
                            <OrderActions order={order} onOrderUpdated={updateOrder} />
                            <OrderRequestDetails order={order} />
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
                  {addressError && <p className="account-location-error" role="alert">{addressError}</p>}
                  {addressesError ? <section className="account-card account-empty" role="alert"><p>{addressesError}</p></section> : addressesLoading ? <section className="account-card account-empty"><p>Loading saved addresses…</p></section> : addresses.length ? (
                    <div className="account-address-list">
                      {addresses.map((address) => (
                        <article className="account-card account-saved-address" key={address.id}>
                          <div className="account-saved-address-heading"><div><span className="account-address-label">{address.label || "Address"}</span>{address.isDefault && <span className="account-default-badge">Default</span>}</div></div>
                          <AddressDetails address={address} />
                          <div className="account-address-actions">
                            <button type="button" className="account-button account-button-secondary" aria-label={`Edit ${address.label || "saved"} address`} onClick={() => startAddressForm(address)}>Edit</button>
                            {!address.isDefault && <button type="button" className="account-button account-button-secondary" aria-label={`Set ${address.label || "saved"} address as default`} onClick={() => makeDefaultAddress(address.id)}>Set as default</button>}
                            <button type="button" className="account-button account-button-danger" aria-label={`Delete ${address.label || "saved"} address`} onClick={() => removeAddress(address.id)}>Delete</button>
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

              {activeTab === "notifications" && (
                <div className="account-section">
                  <header className="account-page-heading">
                    <div><h1>Notifications</h1><p>Order updates, status changes, refunds, and store announcements.</p></div>
                    {notifications.some((item) => !item.isRead) && (
                      <button type="button" className="account-button account-button-secondary" onClick={() => markNotificationRead(null)}>
                        Mark all read
                      </button>
                    )}
                  </header>
                  {notificationsLoading && notifications.length === 0 ? (
                    <section className="account-card account-empty"><p>Loading notifications…</p></section>
                  ) : notifications.length === 0 ? (
                    <section className="account-card account-empty">
                      <h2>No notifications yet</h2>
                      <p>Updates about your orders and requests will appear here.</p>
                    </section>
                  ) : (
                    <div className="account-order-list">
                      {notifications.map((item) => (
                        <article
                          className="account-card"
                          key={item._id}
                          style={{
                            padding: "16px 18px",
                            borderColor: item.isRead ? "#e8e2f2" : "#6526c7",
                            background: item.isRead ? "#fff" : "#faf7ff",
                            display: "flex",
                            justifyContent: "space-between",
                            gap: "14px",
                            flexWrap: "wrap",
                            alignItems: "center",
                          }}
                        >
                          <div style={{ minWidth: 0, flex: "1 1 240px" }}>
                            <strong style={{ display: "block", color: "#211a31", fontSize: "14.5px" }}>{item.title}</strong>
                            <p style={{ margin: "4px 0 4px", color: "#5c536d", fontSize: "13px" }}>{item.message}</p>
                            <small style={{ color: "#8a809c", fontSize: "11.5px" }}>{formatDate(item.createdAt)}</small>
                          </div>
                          <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
                            {!item.isRead && (
                              <button
                                type="button"
                                className="account-button account-button-secondary"
                                onClick={() => markNotificationRead(item._id)}
                              >
                                Mark read
                              </button>
                            )}
                            {item.link && (
                              <a className="account-button" href={item.link}>Open</a>
                            )}
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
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
      .account-avatar { width: 44px; height: 44px; flex: 0 0 44px; border-radius: 50%; display: grid; place-items: center; overflow: hidden; color: #fff; font-weight: 800; background: linear-gradient(135deg,#7c3aed,#4c1d95); }
      .account-avatar img { width: 100%; height: 100%; object-fit: cover; }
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
      .status-cancelled { color: #8f2d2d; background: #f1eeee; }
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
      .account-order-status-actions { display: flex; align-items: center; justify-content: flex-end; flex-wrap: wrap; gap: 8px; }
      .account-cancel-order-button { min-height: 34px; padding: 6px 10px; font-size: 12px; }
      .account-cancellation-success { flex-basis: 100%; margin: 0; color: #17653c; font-size: 12px; font-weight: 700; text-align: right; }
      .account-cancellation-details { display: grid; gap: 5px; padding: 12px 14px; border-radius: 9px; background: #f7f5f5; color: #5f2930; }
      .account-cancellation-details p { margin: 0; font-size: 13px; font-weight: 700; }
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
      .account-order-item.is-selectable { grid-template-columns: 18px 45px minmax(0,1fr) auto auto; }
      .account-order-item img, .account-product-placeholder { width: 45px; height: 45px; border-radius: 7px; object-fit: cover; background: #f2ebff; }
      .account-product-placeholder { display: grid; place-items: center; color: #5b21b6; font-weight: 800; }
      .account-item-name { overflow-wrap: anywhere; }
      .account-item-requested { display: block; margin-top: 3px; color: #746b81; font-size: 11px; }
      .account-order-item > span:not(.account-item-name) { color: #746b81; font-size: 13px; }
      .account-order-item input[type="checkbox"], .account-request-item input[type="checkbox"] { width: 17px; height: 17px; accent-color: #6526c7; }
      .account-order-request-tools { display: grid; gap: 12px; padding: 14px; border: 1px solid #e8e2f2; border-radius: 10px; background: #fcfaff; }
      .account-order-request-heading { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px; }
      .account-order-request-heading > strong, .account-order-request-heading > span { color: #34284a; }
      .account-order-action-buttons { display: flex; flex-wrap: wrap; gap: 9px; }
      .account-order-action-buttons .account-button:not(.account-button-secondary):not(.account-button-danger), .account-request-modal .account-button:not(.account-button-secondary):not(.account-button-danger):not(.account-button-ghost) { background: #6526c7; border-color: #6526c7; }
      .account-order-action-buttons .account-button-secondary { color: #6526c7; border-color: #6526c7; }
      .account-order-action-buttons .account-button-danger { color: #a32626; }
      .account-track-order { justify-self: start; color: #6526c7; border-color: #6526c7; }
      .account-window-closed { margin: 0; color: #746b81; font-size: 13px; font-weight: 700; }
      .account-order-requests { display: grid; gap: 10px; }
      .account-order-request { display: grid; gap: 8px; padding: 13px 15px; border: 1px solid #e8e2f2; border-radius: 10px; background: #fcfaff; }
      .account-order-request > p { margin: 0; color: #55496a; font-size: 13px; overflow-wrap: anywhere; }
      .account-request-resolution { color: #6526c7 !important; font-weight: 700; }
      .account-request-photo-links { display: flex; flex-wrap: wrap; gap: 12px; }
      .account-request-photo-links a, .account-request-photos a { color: #6526c7; font-weight: 700; }
      .account-request-timeline { display: flex; justify-content: space-between; gap: 8px; list-style: none; margin: 8px 0 0; padding: 0; }
      .account-request-timeline li { display: grid; justify-items: center; gap: 5px; flex: 1; color: #81798d; font-size: 11px; text-align: center; }
      .account-request-timeline li > span { display: grid; place-items: center; width: 23px; height: 23px; border: 1px solid #ded8e8; border-radius: 50%; color: #746b81; }
      .account-request-timeline li.is-complete { color: #6526c7; font-weight: 700; }
      .account-request-timeline li.is-complete > span { border-color: #6526c7; background: #6526c7; color: #fff; }
      .account-request-timeline li.is-rejected { color: #a32626; font-weight: 700; }
      .account-request-backdrop { position: fixed; inset: 0; z-index: 1200; display: flex; justify-content: center; align-items: center; padding: 20px; background: rgb(24 17 38 / 58%); }
      .account-request-modal { width: min(560px, 100%); max-height: min(90vh, 850px); overflow-y: auto; padding: 24px; border-radius: 18px; background: #fff; box-shadow: 0 24px 80px rgb(21 12 35 / 28%); }
      .account-request-modal-heading { display: flex; justify-content: space-between; align-items: flex-start; gap: 14px; margin-bottom: 18px; }
      .account-request-modal-heading h2 { margin: 5px 0 0; color: #211a31; font-size: 22px; }
      .account-request-close { width: 36px; height: 36px; border: 1px solid #e8e2f2; border-radius: 50%; background: #fff; color: #514762; font-size: 24px; line-height: 1; cursor: pointer; }
      .account-request-form { display: grid; gap: 15px; }
      .account-request-form textarea { width: 100%; padding: 10px 11px; resize: vertical; border: 1px solid #dcd5e7; border-radius: 8px; color: #211a31; font: inherit; }
      .account-request-items-field { display: grid; gap: 10px; margin: 0; padding: 12px; border: 1px solid #e8e2f2; border-radius: 9px; }
      .account-request-items-field legend { padding: 0 5px; color: #514762; font-size: 13px; font-weight: 700; }
      .account-request-item { display: flex; align-items: center; flex-wrap: wrap; gap: 9px; color: #34284a; font-size: 13px; }
      .account-request-item small { flex-basis: 100%; margin-left: 26px; color: #746b81; }
      .account-request-photos { display: grid; gap: 7px; list-style: none; margin: -5px 0 0; padding: 0; }
      .account-request-photos li { display: flex; justify-content: space-between; gap: 10px; }
      .account-request-photos button { border: 0; background: none; color: #a32626; font: inherit; cursor: pointer; }
      .account-request-error { margin: 0; color: #a32626; font-size: 13px; }
      .account-request-modal-actions { display: flex; justify-content: flex-end; flex-wrap: wrap; gap: 9px; padding-top: 4px; }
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
        .account-stat span { font-size: 13px; }
        .account-stat strong { font-size: 22px; }
        .account-button, .account-tab { min-height: 44px; font-size: 14px; }
        .account-dashboard input, .account-dashboard select, .account-dashboard textarea { min-height: 44px; font-size: 16px; }
        .account-page-heading { align-items: flex-start; flex-direction: column; }
        .account-filters, .account-filters label { width: 100%; }
        .account-order { padding: 15px; }
        .account-order-bottom { grid-template-columns: 1fr; }
        .account-form-grid { grid-template-columns: minmax(0,1fr); }
        .account-default-address { flex-direction: column; }
        .account-timeline { gap: 2px; }
        .account-timeline li { font-size: 11px; }
        .account-timeline li:not(:last-child)::after { left: calc(50% + 13px); right: calc(-50% + 13px); }
        .account-order-item { grid-template-columns: 40px minmax(0,1fr) auto; gap: 8px; }
        .account-order-item.is-selectable { grid-template-columns: 18px 40px minmax(0,1fr) auto; }
        .account-order-item img, .account-product-placeholder { width: 40px; height: 40px; }
        .account-order-item > span:not(.account-item-name) { grid-column: 2; }
        .account-order-item.is-selectable > span:not(.account-item-name) { grid-column: 3; }
        .account-order-item > strong { grid-column: 3; grid-row: 1 / span 2; }
        .account-order-item.is-selectable > strong { grid-column: 4; }
        .account-request-backdrop { align-items: stretch; padding: 0; }
        .account-request-modal { width: 100%; max-height: 100dvh; min-height: 100dvh; padding: 22px 18px; border-radius: 0; }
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
