"use client";

let scriptPromise = null;

function loadRecaptchaScript(siteKey) {
  if (typeof window === "undefined" || !siteKey) return Promise.resolve(null);
  if (window.grecaptcha?.execute) return Promise.resolve(window.grecaptcha);
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise((resolve) => {
    const existing = document.querySelector('script[data-mitra-recaptcha="true"]');
    if (existing) {
      existing.addEventListener("load", () => resolve(window.grecaptcha || null), { once: true });
      existing.addEventListener("error", () => resolve(null), { once: true });
      return;
    }

    const script = document.createElement("script");
    script.src = `https://www.google.com/recaptcha/api.js?render=${encodeURIComponent(siteKey)}`;
    script.async = true;
    script.defer = true;
    script.dataset.mitraRecaptcha = "true";
    script.onload = () => resolve(window.grecaptcha || null);
    script.onerror = () => resolve(null);
    document.head.appendChild(script);
  });

  return scriptPromise;
}

export async function executeRecaptcha(action) {
  const siteKey = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY;
  if (!siteKey || typeof window === "undefined") return null;

  try {
    const grecaptcha = await loadRecaptchaScript(siteKey);
    if (!grecaptcha?.ready || !grecaptcha?.execute) return null;
    return await new Promise((resolve) => {
      grecaptcha.ready(async () => {
        try {
          const token = await grecaptcha.execute(siteKey, { action });
          resolve(token || null);
        } catch {
          resolve(null);
        }
      });
    });
  } catch {
    return null;
  }
}
