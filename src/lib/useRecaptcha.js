"use client";

let scriptPromise = null;

async function getRecaptchaSettings(action) {
  const response = await fetch(`/api/integrations/public?form=${encodeURIComponent(action)}`, {
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Public integration settings are unavailable.");
  const settings = await response.json();
  return settings.recaptcha || {};
}

function loadRecaptchaScript(siteKey) {
  if (typeof window === "undefined" || !siteKey) return Promise.resolve(null);
  if (window.grecaptcha?.execute) return Promise.resolve(window.grecaptcha);
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise((resolve) => {
    const existing = document.querySelector('script[data-mitra-recaptcha="true"]');
    if (existing) {
      existing.addEventListener("load", () => {
        const grecaptcha = window.grecaptcha || null;
        if (!grecaptcha) {
          scriptPromise = null;
          existing.remove();
        }
        resolve(grecaptcha);
      }, { once: true });
      existing.addEventListener("error", () => {
        scriptPromise = null;
        existing.remove();
        resolve(null);
      }, { once: true });
      return;
    }

    const script = document.createElement("script");
    script.src = `https://www.google.com/recaptcha/api.js?render=${encodeURIComponent(siteKey)}`;
    script.async = true;
    script.defer = true;
    script.dataset.mitraRecaptcha = "true";
    script.onload = () => {
      const grecaptcha = window.grecaptcha || null;
      if (!grecaptcha) {
        scriptPromise = null;
        script.remove();
      }
      resolve(grecaptcha);
    };
    script.onerror = () => {
      scriptPromise = null;
      script.remove();
      resolve(null);
    };
    document.head.appendChild(script);
  });

  return scriptPromise;
}

async function executeRecaptcha(siteKey, action) {
  if (!siteKey || typeof window === "undefined") return null;

  try {
    const grecaptcha = await loadRecaptchaScript(siteKey);
    if (!grecaptcha?.ready || !grecaptcha?.execute) return null;
    return await new Promise((resolve) => {
      grecaptcha.ready(async () => {
        try {
          resolve(await grecaptcha.execute(siteKey, { action }) || null);
        } catch {
          resolve(null);
        }
      });
    });
  } catch {
    return null;
  }
}

export async function submitWithRecaptcha(action, submit) {
  const settings = await getRecaptchaSettings(action);

  const send = async () => {
    const token = settings.enabled ? await executeRecaptcha(settings.siteKey, action) : null;
    const response = await submit(token);
    const data = await response.json().catch(() => ({}));
    return { response, data, token };
  };

  let result = await send();
  if (settings.enabled && settings.retryOnFirstFailure && result.token
    && result.data.error === "Spam check failed") {
    result = await send();
  }
  return result;
}
