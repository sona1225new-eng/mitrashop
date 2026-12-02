"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";

const AuthContext = createContext(null);

const USERS_KEY = "mitra-shop-demo-users";
const SESSION_KEY = "mitra-shop-session";
const ADDRESSES_KEY = "mitra-shop-addresses";
const ORDERS_KEY = "mitra-shop-orders";
const PAYMENTS_KEY = "mitra-shop-payment-methods";
const NOTIFICATIONS_KEY = "mitra-shop-notifications";
const SUPPORT_KEY = "mitra-shop-support-requests";

const DEMO_USER_ID = "user-demo-aarav";

const DEFAULT_DEMO_USER = {
  id: DEMO_USER_ID,
  fullName: "Aarav Sharma",
  email: "aarav.sharma@mitrashop.demo",
  mobile: "9876543210",
  passwordHash: btoa("Mitra@123"),
  createdAt: "2026-06-15T10:30:00.000Z",
  isDemo: true,
};

const DEFAULT_DEMO_ADDRESSES = [
  {
    id: "addr-1",
    userId: DEMO_USER_ID,
    label: "Home",
    fullName: "Aarav Sharma",
    email: "aarav.sharma@mitrashop.demo",
    mobile: "9876543210",
    address: "B-402, Lotus Enclave, Sector 18",
    landmark: "Near Metro Gate 2",
    city: "Noida",
    state: "Delhi NCR",
    pincode: "201301",
    isDefault: true,
  },
  {
    id: "addr-2",
    userId: DEMO_USER_ID,
    label: "Lab / Office",
    fullName: "Aarav Sharma",
    email: "aarav.sharma@mitrashop.demo",
    mobile: "9876543210",
    address: "14, Maker Innovation Hub, Indiranagar",
    landmark: "Opposite Tech Park",
    city: "Bengaluru",
    state: "Karnataka",
    pincode: "560038",
    isDefault: false,
  },
];

const DEFAULT_DEMO_ORDERS = [
  {
    orderId: "MITRA-DEMO-4821",
    userId: DEMO_USER_ID,
    isDemo: true,
    createdAt: "2026-11-22T14:20:00.000Z",
    status: "In Transit",
    trackingStep: 3,
    estimatedDelivery: "2026-11-30",
    customer: {
      fullName: "Aarav Sharma",
      email: "aarav.sharma@mitrashop.demo",
      mobile: "9876543210",
    },
    shippingAddress: DEFAULT_DEMO_ADDRESSES[0],
    payment: {
      method: "upi",
      label: "UPI (GPAY)",
      status: "Demo Verified",
    },
    items: [
      {
        id: "arduino-uno-r3",
        name: "Arduino Uno R3 Development Board",
        category: "Development boards",
        image: "photo-1518770660439-4636190af475",
        price: 1299,
        quantity: 1,
        total: 1299,
      },
      {
        id: "esp32-wifi-kit",
        name: "ESP32 Wi-Fi + Bluetooth Dev Kit",
        category: "IoT & wireless",
        image: "photo-1555664424-778a1e5e1b48",
        price: 649,
        quantity: 2,
        total: 1298,
      },
    ],
    pricing: {
      subtotal: 2597,
      discount: 260,
      couponCode: "MITRA10",
      shipping: 0,
      grandTotal: 2337,
    },
  },
  {
    orderId: "MITRA-DEMO-3190",
    userId: DEMO_USER_ID,
    isDemo: true,
    createdAt: "2026-10-18T09:45:00.000Z",
    status: "Delivered",
    trackingStep: 5,
    estimatedDelivery: "2026-10-22",
    customer: {
      fullName: "Aarav Sharma",
      email: "aarav.sharma@mitrashop.demo",
      mobile: "9876543210",
    },
    shippingAddress: DEFAULT_DEMO_ADDRESSES[1],
    payment: {
      method: "card",
      label: "Visa •••• 4242",
      status: "Demo Verified",
    },
    items: [
      {
        id: "soldering-station",
        name: "Precision Soldering Iron Station",
        category: "Tools & lab",
        image: "photo-1581092160607-ee22621dd758",
        price: 2499,
        quantity: 1,
        total: 2499,
      },
    ],
    pricing: {
      subtotal: 2499,
      discount: 0,
      couponCode: null,
      shipping: 0,
      grandTotal: 2499,
    },
  },
];

const DEFAULT_DEMO_PAYMENTS = [
  {
    id: "pay-demo-1",
    userId: DEMO_USER_ID,
    type: "card",
    brand: "Visa",
    last4: "4242",
    expiry: "08/28",
    holderName: "Aarav Sharma",
    isDefault: true,
  },
  {
    id: "pay-demo-2",
    userId: DEMO_USER_ID,
    type: "upi",
    upiHandle: "aarav.sharma@okaxis",
    label: "Google Pay UPI",
    isDefault: false,
  },
];

const DEFAULT_DEMO_NOTIFICATIONS = [
  {
    id: "notif-1",
    userId: DEMO_USER_ID,
    title: "Order #MITRA-DEMO-4821 is in transit",
    message: "Your maker kit shipment has left the Delhi NCR hub and is scheduled for delivery soon.",
    type: "order",
    date: "2026-11-27T11:15:00.000Z",
    read: false,
  },
  {
    id: "notif-2",
    userId: DEMO_USER_ID,
    title: "Welcome to Mitra Shop Demo Account",
    message: "Use code MITRA10 at checkout for 10% off orders above ₹1,500.",
    type: "promo",
    date: "2026-11-15T08:00:00.000Z",
    read: true,
  },
];

const DEFAULT_DEMO_SUPPORT = [
  {
    id: "SUP-2041",
    userId: DEMO_USER_ID,
    orderId: "MITRA-DEMO-3190",
    type: "Support",
    subject: "Calibration guide for Soldering Station",
    reason: "Requested PDF temperature calibration sheet for the Precision Soldering Iron Station.",
    status: "Resolved",
    createdAt: "2026-10-24T12:10:00.000Z",
  },
];

function readJson(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.error(`Failed to persist ${key}`, err);
  }
}

function sanitizeUser(user) {
  if (!user) return null;
  const { passwordHash, ...safe } = user;
  return safe;
}

function normalizePhone(value) {
  return String(value || "").replace(/\D/g, "").slice(-10);
}

function detectCardBrand(numberDigits) {
  if (/^4/.test(numberDigits)) return "Visa";
  if (/^5[1-5]/.test(numberDigits) || /^2[2-7]/.test(numberDigits)) return "Mastercard";
  if (/^6/.test(numberDigits)) return "RuPay";
  return "Card";
}

export function AuthProvider({ children }) {
  const [users, setUsers] = useState([]);
  const [sessionUserId, setSessionUserId] = useState(null);
  const [allAddresses, setAllAddresses] = useState([]);
  const [allOrders, setAllOrders] = useState([]);
  const [allPayments, setAllPayments] = useState([]);
  const [allNotifications, setAllNotifications] = useState([]);
  const [allSupport, setAllSupport] = useState([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    // Seed demo user if none exists
    let storedUsers = readJson(USERS_KEY, null);
    if (!Array.isArray(storedUsers) || storedUsers.length === 0) {
      storedUsers = [DEFAULT_DEMO_USER];
      writeJson(USERS_KEY, storedUsers);
    }

    let storedAddresses = readJson(ADDRESSES_KEY, null);
    if (!Array.isArray(storedAddresses) || storedAddresses.length === 0) {
      storedAddresses = DEFAULT_DEMO_ADDRESSES;
      writeJson(ADDRESSES_KEY, storedAddresses);
    }

    let storedOrders = readJson(ORDERS_KEY, null);
    if (!Array.isArray(storedOrders) || storedOrders.length === 0) {
      storedOrders = DEFAULT_DEMO_ORDERS;
      writeJson(ORDERS_KEY, storedOrders);
    }

    let storedPayments = readJson(PAYMENTS_KEY, null);
    if (!Array.isArray(storedPayments)) {
      storedPayments = DEFAULT_DEMO_PAYMENTS;
      writeJson(PAYMENTS_KEY, storedPayments);
    }

    let storedNotifications = readJson(NOTIFICATIONS_KEY, null);
    if (!Array.isArray(storedNotifications)) {
      storedNotifications = DEFAULT_DEMO_NOTIFICATIONS;
      writeJson(NOTIFICATIONS_KEY, storedNotifications);
    }

    let storedSupport = readJson(SUPPORT_KEY, null);
    if (!Array.isArray(storedSupport)) {
      storedSupport = DEFAULT_DEMO_SUPPORT;
      writeJson(SUPPORT_KEY, storedSupport);
    }

    const session = readJson(SESSION_KEY, null);

    setUsers(storedUsers);
    setAllAddresses(storedAddresses);
    setAllOrders(storedOrders);
    setAllPayments(storedPayments);
    setAllNotifications(storedNotifications);
    setAllSupport(storedSupport);
    setSessionUserId(session?.userId || null);
    setHydrated(true);
  }, []);

  // Cross-tab sync
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === SESSION_KEY) {
        const s = readJson(SESSION_KEY, null);
        setSessionUserId(s?.userId || null);
      }
      if (e.key === USERS_KEY) setUsers(readJson(USERS_KEY, []));
      if (e.key === ADDRESSES_KEY) setAllAddresses(readJson(ADDRESSES_KEY, []));
      if (e.key === ORDERS_KEY) setAllOrders(readJson(ORDERS_KEY, []));
      if (e.key === PAYMENTS_KEY) setAllPayments(readJson(PAYMENTS_KEY, []));
      if (e.key === NOTIFICATIONS_KEY) setAllNotifications(readJson(NOTIFICATIONS_KEY, []));
      if (e.key === SUPPORT_KEY) setAllSupport(readJson(SUPPORT_KEY, []));
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const currentUserRaw = useMemo(
    () => users.find((u) => u.id === sessionUserId) || null,
    [users, sessionUserId]
  );

  const user = useMemo(() => sanitizeUser(currentUserRaw), [currentUserRaw]);

  // Scoped customer data — users can only access their own records
  const addresses = useMemo(() => {
    if (!user) return [];
    return allAddresses.filter((addr) => {
      if (addr.userId) return addr.userId === user.id;
      return user.id === DEMO_USER_ID;
    });
  }, [allAddresses, user]);

  const orders = useMemo(() => {
    if (!user) return [];
    return allOrders.filter((ord) => {
      if (ord.userId) return ord.userId === user.id;
      const matchEmail = ord.customer?.email?.toLowerCase() === user.email?.toLowerCase();
      const matchMobile = normalizePhone(ord.customer?.mobile) === normalizePhone(user.mobile);
      return matchEmail || matchMobile;
    });
  }, [allOrders, user]);

  const paymentMethods = useMemo(() => {
    if (!user) return [];
    return allPayments.filter((p) => p.userId === user.id);
  }, [allPayments, user]);

  const notifications = useMemo(() => {
    if (!user) return [];
    return allNotifications.filter((n) => n.userId === user.id);
  }, [allNotifications, user]);

  const supportRequests = useMemo(() => {
    if (!user) return [];
    return allSupport.filter((s) => s.userId === user.id);
  }, [allSupport, user]);

  const value = useMemo(() => ({
    user,
    hydrated,
    isAuthenticated: Boolean(user),
    addresses,
    orders,
    paymentMethods,
    notifications,
    unreadNotificationsCount: notifications.filter((n) => !n.read).length,
    supportRequests,

    async login({ identifier, password }) {
      const cleanId = String(identifier || "").trim().toLowerCase();
      const cleanPhone = normalizePhone(identifier);
      const found = users.find(
        (u) =>
          u.email.toLowerCase() === cleanId ||
          (cleanPhone.length === 10 && normalizePhone(u.mobile) === cleanPhone)
      );
      if (!found) {
        try {
          const response = await fetch("/api/customer/auth", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ mode: "login", identifier, password }),
          });
          const result = await response.json();
          if (!response.ok) return { ok: false, error: result.error || "No account found with this email or mobile number." };
          const remoteUser = {
            id: result.customer.id,
            fullName: result.customer.fullName,
            email: result.customer.email,
            mobile: result.customer.mobile,
            passwordHash: btoa(password),
            createdAt: new Date().toISOString(),
            isDemo: false,
          };
          const nextUsers = [remoteUser, ...users];
          writeJson(USERS_KEY, nextUsers);
          setUsers(nextUsers);
          writeJson(SESSION_KEY, { userId: remoteUser.id, signedInAt: new Date().toISOString() });
          setSessionUserId(remoteUser.id);
          return { ok: true, user: sanitizeUser(remoteUser) };
        } catch (error) {
          console.error("Could not sign in with the customer database:", error);
          return { ok: false, error: "Customer sign-in is currently unavailable. Please try again." };
        }
      }
      if (found.passwordHash !== btoa(password)) {
        return { ok: false, error: "Incorrect password. Please try again." };
      }
      let syncWarning = "";
      try {
        const response = await fetch("/api/customer/auth", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: "legacy",
            fullName: found.fullName,
            email: found.email,
            mobile: normalizePhone(found.mobile),
            password,
          }),
        });
        if (!response.ok) {
          const result = await response.json();
          syncWarning = result.error || "Order sync is currently unavailable.";
        }
      } catch (error) {
        console.error("Could not sync customer login with the server:", error);
        syncWarning = "Signed in on this device; server-side order sync is unavailable.";
      }
      writeJson(SESSION_KEY, { userId: found.id, signedInAt: new Date().toISOString() });
      setSessionUserId(found.id);
      return { ok: true, user: sanitizeUser(found), warning: syncWarning };
    },

    async signup({ fullName, email, mobile, password }) {
      const cleanEmail = String(email || "").trim().toLowerCase();
      const cleanMobile = normalizePhone(mobile);
      const exists = users.some(
        (u) =>
          u.email.toLowerCase() === cleanEmail ||
          (cleanMobile.length === 10 && normalizePhone(u.mobile) === cleanMobile)
      );
      if (exists) {
        return { ok: false, error: "An account with this email or mobile number already exists." };
      }
      let syncWarning = "";
      try {
        const response = await fetch("/api/customer/auth", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: "signup",
            fullName: fullName.trim(),
            email: cleanEmail,
            mobile: cleanMobile,
            password,
          }),
        });
        if (!response.ok && response.status !== 503) {
          const result = await response.json();
          return { ok: false, error: result.error || "Could not create the account." };
        }
        if (response.status === 503) syncWarning = "Account is saved on this device; server-side order sync is unavailable.";
      } catch (error) {
        console.error("Could not sync customer signup with the server:", error);
        syncWarning = "Account is saved on this device; server-side order sync is unavailable.";
      }
      const newUser = {
        id: `user-${Date.now().toString(36)}`,
        fullName: fullName.trim(),
        email: cleanEmail,
        mobile: cleanMobile,
        passwordHash: btoa(password),
        createdAt: new Date().toISOString(),
        isDemo: true,
      };
      const nextUsers = [newUser, ...users];
      writeJson(USERS_KEY, nextUsers);
      setUsers(nextUsers);

      // Welcome notification for new user
      const welcomeNotif = {
        id: `notif-${Date.now()}`,
        userId: newUser.id,
        title: `Welcome to Mitra Shop, ${newUser.fullName.split(" ")[0]}!`,
        message: "Your demo customer account is ready. Add a delivery address or browse electronics & maker kits.",
        type: "account",
        date: new Date().toISOString(),
        read: false,
      };
      const nextNotifs = [welcomeNotif, ...allNotifications];
      writeJson(NOTIFICATIONS_KEY, nextNotifs);
      setAllNotifications(nextNotifs);

      writeJson(SESSION_KEY, { userId: newUser.id, signedInAt: new Date().toISOString() });
      setSessionUserId(newUser.id);
      return { ok: true, user: sanitizeUser(newUser), warning: syncWarning };
    },

    findAccountForReset(identifier) {
      const cleanId = String(identifier || "").trim().toLowerCase();
      const cleanPhone = normalizePhone(identifier);
      const found = users.find(
        (u) =>
          u.email.toLowerCase() === cleanId ||
          (cleanPhone.length === 10 && normalizePhone(u.mobile) === cleanPhone)
      );
      if (!found) {
        return { ok: false, error: "No account matches that email or mobile number." };
      }
      return { ok: true, demoCode: "MITRA-2026", maskedEmail: found.email };
    },

    resetPassword({ identifier, newPassword }) {
      const cleanId = String(identifier || "").trim().toLowerCase();
      const cleanPhone = normalizePhone(identifier);
      const idx = users.findIndex(
        (u) =>
          u.email.toLowerCase() === cleanId ||
          (cleanPhone.length === 10 && normalizePhone(u.mobile) === cleanPhone)
      );
      if (idx === -1) {
        return { ok: false, error: "Account not found." };
      }
      const nextUsers = users.map((u, i) =>
        i === idx ? { ...u, passwordHash: btoa(newPassword) } : u
      );
      writeJson(USERS_KEY, nextUsers);
      setUsers(nextUsers);
      return { ok: true };
    },

    logout() {
      fetch("/api/customer/auth/logout", { method: "POST" }).catch((error) => {
        console.error("Could not clear the server customer session:", error);
      });
      try {
        window.localStorage.removeItem(SESSION_KEY);
      } catch {
        // ignore
      }
      setSessionUserId(null);
    },

    updateProfile({ fullName, email, mobile }) {
      if (!user) return { ok: false, error: "Not signed in." };
      const cleanEmail = String(email || "").trim().toLowerCase();
      const cleanMobile = normalizePhone(mobile);
      const conflict = users.some(
        (u) =>
          u.id !== user.id &&
          (u.email.toLowerCase() === cleanEmail ||
            (cleanMobile.length === 10 && normalizePhone(u.mobile) === cleanMobile))
      );
      if (conflict) {
        return { ok: false, error: "That email or mobile number is already used by another account." };
      }
      const nextUsers = users.map((u) =>
        u.id === user.id
          ? { ...u, fullName: fullName.trim(), email: cleanEmail, mobile: cleanMobile }
          : u
      );
      writeJson(USERS_KEY, nextUsers);
      setUsers(nextUsers);
      fetch("/api/customer/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName: fullName.trim(), email: cleanEmail, mobile: cleanMobile }),
      }).then(async (response) => {
        if (!response.ok && response.status !== 401) {
          const result = await response.json();
          console.error("Could not sync customer profile:", result.error);
        }
      }).catch((error) => console.error("Could not sync customer profile:", error));
      return { ok: true };
    },

    async changePassword({ currentPassword, newPassword }) {
      if (!currentUserRaw) return { ok: false, error: "Not signed in." };
      if (currentUserRaw.passwordHash !== btoa(currentPassword)) {
        return { ok: false, error: "Current password is incorrect." };
      }
      if (newPassword === currentPassword) {
        return { ok: false, error: "New password must be different from your current password." };
      }
      const nextUsers = users.map((u) =>
        u.id === currentUserRaw.id ? { ...u, passwordHash: btoa(newPassword) } : u
      );
      writeJson(USERS_KEY, nextUsers);
      setUsers(nextUsers);
      try {
        const response = await fetch("/api/customer/password", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ currentPassword, newPassword }),
        });
        if (!response.ok && response.status !== 401) {
          const result = await response.json();
          return { ok: false, error: result.error || "Could not update the server password." };
        }
      } catch (error) {
        console.error("Could not sync customer password:", error);
      }
      return { ok: true };
    },

    // Address CRUD
    addAddress(addrData) {
      if (!user) return;
      const shouldBeDefault = addrData.isDefault || addresses.length === 0;
      const newAddr = {
        ...addrData,
        id: `addr-${Date.now()}`,
        userId: user.id,
        isDefault: shouldBeDefault,
      };
      const updated = allAddresses.map((a) =>
        a.userId === user.id && shouldBeDefault ? { ...a, isDefault: false } : a
      );
      const next = [newAddr, ...updated];
      writeJson(ADDRESSES_KEY, next);
      setAllAddresses(next);
    },

    updateAddress(id, addrData) {
      if (!user) return;
      const next = allAddresses.map((a) => {
        if (a.userId !== user.id && !(user.id === DEMO_USER_ID && !a.userId)) return a;
        if (a.id === id) {
          return { ...a, ...addrData, userId: user.id };
        }
        return addrData.isDefault ? { ...a, isDefault: false } : a;
      });
      writeJson(ADDRESSES_KEY, next);
      setAllAddresses(next);
    },

    deleteAddress(id) {
      if (!user) return;
      const remaining = allAddresses.filter((a) => a.id !== id);
      const userRemaining = remaining.filter((a) => a.userId === user.id);
      if (userRemaining.length > 0 && !userRemaining.some((a) => a.isDefault)) {
        const firstId = userRemaining[0].id;
        const normalized = remaining.map((a) => (a.id === firstId ? { ...a, isDefault: true } : a));
        writeJson(ADDRESSES_KEY, normalized);
        setAllAddresses(normalized);
        return;
      }
      writeJson(ADDRESSES_KEY, remaining);
      setAllAddresses(remaining);
    },

    setDefaultAddress(id) {
      if (!user) return;
      const next = allAddresses.map((a) => {
        if (a.userId !== user.id && !(user.id === DEMO_USER_ID && !a.userId)) return a;
        return { ...a, userId: user.id, isDefault: a.id === id };
      });
      writeJson(ADDRESSES_KEY, next);
      setAllAddresses(next);
    },

    // Tokenized/masked payment methods (NEVER store raw card numbers or CVV)
    addPaymentMethod(payload) {
      if (!user) return { ok: false, error: "Not signed in." };
      const shouldBeDefault = payload.isDefault || paymentMethods.length === 0;
      let entry;
      if (payload.type === "upi") {
        entry = {
          id: `pay-${Date.now()}`,
          userId: user.id,
          type: "upi",
          upiHandle: payload.upiHandle.trim(),
          label: payload.label?.trim() || "UPI ID",
          isDefault: shouldBeDefault,
        };
      } else {
        const digits = String(payload.cardNumber || "").replace(/\D/g, "");
        if (digits.length < 13 || digits.length > 19) {
          return { ok: false, error: "Enter a valid card number to tokenize." };
        }
        entry = {
          id: `pay-${Date.now()}`,
          userId: user.id,
          type: "card",
          brand: detectCardBrand(digits),
          last4: digits.slice(-4),
          expiry: payload.expiry.trim(),
          holderName: payload.holderName.trim(),
          isDefault: shouldBeDefault,
        };
      }
      const updated = allPayments.map((p) =>
        p.userId === user.id && shouldBeDefault ? { ...p, isDefault: false } : p
      );
      const next = [entry, ...updated];
      writeJson(PAYMENTS_KEY, next);
      setAllPayments(next);
      return { ok: true };
    },

    deletePaymentMethod(id) {
      if (!user) return;
      const next = allPayments.filter((p) => !(p.id === id && p.userId === user.id));
      writeJson(PAYMENTS_KEY, next);
      setAllPayments(next);
    },

    setDefaultPaymentMethod(id) {
      if (!user) return;
      const next = allPayments.map((p) =>
        p.userId === user.id ? { ...p, isDefault: p.id === id } : p
      );
      writeJson(PAYMENTS_KEY, next);
      setAllPayments(next);
    },

    // Notifications
    markNotificationRead(id) {
      if (!user) return;
      const next = allNotifications.map((n) =>
        n.id === id && n.userId === user.id ? { ...n, read: true } : n
      );
      writeJson(NOTIFICATIONS_KEY, next);
      setAllNotifications(next);
    },

    markAllNotificationsRead() {
      if (!user) return;
      const next = allNotifications.map((n) =>
        n.userId === user.id ? { ...n, read: true } : n
      );
      writeJson(NOTIFICATIONS_KEY, next);
      setAllNotifications(next);
    },

    // Support / Return & Refund requests
    createSupportRequest({ orderId, type, subject, reason }) {
      if (!user) return null;
      const newReq = {
        id: `SUP-${Math.floor(1000 + Math.random() * 9000)}`,
        userId: user.id,
        orderId: orderId || "General",
        type,
        subject: subject.trim(),
        reason: reason.trim(),
        status: "Open (Demo)",
        createdAt: new Date().toISOString(),
      };
      const next = [newReq, ...allSupport];
      writeJson(SUPPORT_KEY, next);
      setAllSupport(next);
      return newReq;
    },

    refreshOrdersFromStorage() {
      setAllOrders(readJson(ORDERS_KEY, []));
    },
  }), [
    user,
    currentUserRaw,
    hydrated,
    users,
    addresses,
    allAddresses,
    orders,
    paymentMethods,
    allPayments,
    notifications,
    allNotifications,
    supportRequests,
    allSupport,
  ]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider.");
  return ctx;
}
