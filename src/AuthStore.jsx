"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { submitWithRecaptcha } from "./lib/useRecaptcha.js";

const AuthContext = createContext(null);

async function readResponse(response) {
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "The request could not be completed.");
  return result;
}

function replaceAddresses(result, setAddresses, setAddressesError) {
  if (!Array.isArray(result.items)) throw new Error("The saved-address response was invalid.");
  setAddresses(result.items);
  setAddressesError("");
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [addresses, setAddresses] = useState([]);
  const [addressesLoading, setAddressesLoading] = useState(false);
  const [addressesError, setAddressesError] = useState("");
  const [hydrated, setHydrated] = useState(false);
  const [authError, setAuthError] = useState("");
  const authRequestVersion = useRef(0);

  useEffect(() => {
    let active = true;
    const requestVersion = ++authRequestVersion.current;

    async function loadSession() {
      try {
        const response = await fetch("/api/customer/auth/session", { cache: "no-store" });
        if (response.status === 401) {
          if (active && authRequestVersion.current === requestVersion) {
            setUser(null);
            setAuthError("");
          }
          return;
        }
        const result = await readResponse(response);
        if (active && authRequestVersion.current === requestVersion) {
          setUser(result.customer);
          setAuthError("");
        }
      } catch (error) {
        console.error("Could not load the customer session:", error);
        if (active && authRequestVersion.current === requestVersion) {
          setUser(null);
          setAuthError(error.message || "Could not verify the customer session.");
        }
      } finally {
        if (active) setHydrated(true);
      }
    }

    loadSession();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    if (!user) {
      setAddresses([]);
      setAddressesLoading(false);
      setAddressesError("");
      return () => {
        active = false;
      };
    }

    setAddressesLoading(true);
    setAddressesError("");
    fetch("/api/customer/addresses", { cache: "no-store" })
      .then(readResponse)
      .then((result) => {
        if (!Array.isArray(result.items)) throw new Error("The saved-address response was invalid.");
        if (active) setAddresses(result.items);
      })
      .catch((error) => {
        console.error("Could not load saved customer addresses:", error);
        if (active) {
          setAddresses([]);
          setAddressesError(error.message || "Could not load saved addresses.");
        }
      })
      .finally(() => {
        if (active) setAddressesLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user?.id]);

  const value = {
    user,
    hydrated,
    isAuthenticated: Boolean(user),
    authError,
    addresses,
    addressesLoading,
    addressesError,

    async login({ identifier, password }) {
      try {
        const { response, data } = await submitWithRecaptcha("login", (recaptchaToken) => fetch("/api/customer/auth", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mode: "login", identifier, password, recaptchaToken }),
        }));
        if (!response.ok) throw new Error(data.error || "The request could not be completed.");
        const result = data;
        authRequestVersion.current += 1;
        setUser(result.customer);
        setAuthError("");
        setHydrated(true);
        return { ok: true, user: result.customer };
      } catch (error) {
        return { ok: false, error: error.message || "Customer sign-in is currently unavailable. Please try again." };
      }
    },

    async signup({ fullName, email, mobile, password }) {
      try {
        const { response, data } = await submitWithRecaptcha("signup", (recaptchaToken) => fetch("/api/customer/auth", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mode: "signup", fullName, email, mobile, password, recaptchaToken }),
        }));
        if (!response.ok) throw new Error(data.error || "The request could not be completed.");
        const result = data;
        authRequestVersion.current += 1;
        setUser(result.customer);
        setAuthError("");
        setHydrated(true);
        return { ok: true, user: result.customer };
      } catch (error) {
        return { ok: false, error: error.message || "Could not create the account." };
      }
    },

    async logout() {
      const response = await fetch("/api/customer/auth/logout", { method: "POST" });
      await readResponse(response);
      authRequestVersion.current += 1;
      setUser(null);
      setAddresses([]);
      setAuthError("");
    },

    async updateProfile({ fullName, email, mobile }) {
      try {
        const response = await fetch("/api/customer/profile", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ fullName, email, mobile }),
        });
        await readResponse(response);
        setUser((current) => current ? { ...current, fullName, email, mobile } : current);
        return { ok: true };
      } catch (error) {
        return { ok: false, error: error.message || "Could not update your profile." };
      }
    },

    async changePassword({ currentPassword, newPassword }) {
      try {
        const response = await fetch("/api/customer/password", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ currentPassword, newPassword }),
        });
        await readResponse(response);
        return { ok: true };
      } catch (error) {
        return { ok: false, error: error.message || "Could not update your password." };
      }
    },

    async addAddress(address) {
      const response = await fetch("/api/customer/addresses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(address),
      });
      const result = await readResponse(response);
      replaceAddresses(result, setAddresses, setAddressesError);
    },

    async updateAddress(id, address) {
      const response = await fetch("/api/customer/addresses", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, address }),
      });
      const result = await readResponse(response);
      replaceAddresses(result, setAddresses, setAddressesError);
    },

    async deleteAddress(id) {
      const response = await fetch("/api/customer/addresses", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const result = await readResponse(response);
      replaceAddresses(result, setAddresses, setAddressesError);
    },

    async setDefaultAddress(id) {
      const response = await fetch("/api/customer/addresses", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, isDefault: true }),
      });
      const result = await readResponse(response);
      replaceAddresses(result, setAddresses, setAddressesError);
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider.");
  return context;
}
