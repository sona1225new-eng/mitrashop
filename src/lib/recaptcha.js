import { connectToDatabase } from "./db.js";
import { getIntegrationProvider, getRecaptchaThreshold, isRecaptchaFormEnabled } from "./integrations.js";
import RecaptchaCheck from "../models/RecaptchaCheck.js";

const ACTION_FORM_NAMES = {
  admin_login: "Admin login",
  login: "Customer login",
  signup: "Customer signup",
  contact: "Contact form",
  newsletter: "Newsletter",
  checkout: "Checkout",
};

async function saveCheck(form, data) {
  try {
    await connectToDatabase();
    await RecaptchaCheck.create({
      form: ACTION_FORM_NAMES[form] || form,
      score: data.score,
      success: data.success,
      skipped: Boolean(data.skipped),
      errorCodes: data.errorCodes,
      hostname: data.hostname,
      reason: data.reason,
    });
  } catch (error) {
    console.error("Could not save reCAPTCHA check:", error);
  }
}

export async function verifyRecaptcha(token, expectedAction) {
  if (!Object.prototype.hasOwnProperty.call(ACTION_FORM_NAMES, expectedAction)) {
    await saveCheck(expectedAction || "unknown", {
      score: null,
      success: false,
      errorCodes: ["invalid-action"],
      hostname: "",
      reason: "Unsupported form action",
    });
    return { ok: false, error: "Spam check failed", score: null };
  }
  if (expectedAction === "admin_login" && process.env.ADMIN_RECAPTCHA_ENABLED === "false") {
    await saveCheck(expectedAction, {
      score: null,
      success: true,
      skipped: true,
      errorCodes: [],
      hostname: "",
      reason: "Emergency admin bypass",
    });
    return { ok: true, skipped: true, score: null };
  }

  let integration;
  try {
    integration = await getIntegrationProvider("recaptcha");
  } catch (error) {
    console.error("Could not load reCAPTCHA settings:", error);
    return { ok: false, temporary: true, error: "Temporary error, please try again" };
  }

  if (!isRecaptchaFormEnabled(integration.settings, expectedAction)) {
    await saveCheck(expectedAction, {
      score: null,
      success: true,
      skipped: true,
      errorCodes: [],
      hostname: "",
      reason: "Disabled by settings",
    });
    return { ok: true, skipped: true, score: null };
  }

  const secret = integration.values.secretKey;
  if (!secret) {
    await saveCheck(expectedAction, {
      score: null,
      success: false,
      errorCodes: ["missing-secret"],
      hostname: "",
      reason: "Secret key is not configured",
    });
    return { ok: false, error: "Spam check failed", score: null };
  }
  if (!token || typeof token !== "string" || !expectedAction || typeof expectedAction !== "string") {
    await saveCheck(expectedAction, {
      score: null,
      success: false,
      errorCodes: ["missing-input-response"],
      hostname: "",
      reason: "Missing token or action",
    });
    return { ok: false, error: "Spam check failed", score: null };
  }

  let result;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const body = new URLSearchParams({ secret, response: token });
      const response = await fetch("https://www.google.com/recaptcha/api/siteverify", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: body.toString(),
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      });
      result = await response.json();
      if (!response.ok) throw new Error(`Google siteverify returned HTTP ${response.status}.`);
      break;
    } catch (error) {
      if (attempt === 1) {
        console.error("Google reCAPTCHA verification unavailable:", error);
        await saveCheck(expectedAction, {
          score: null,
          success: false,
          errorCodes: ["network-error"],
          hostname: "",
          reason: "Verification service temporarily unavailable",
        });
        return { ok: false, temporary: true, error: "Temporary error, please try again" };
      }
    }
  }

  const score = Number.isFinite(Number(result?.score)) ? Number(result.score) : null;
  const actionMatches = result?.action === expectedAction;
  const threshold = getRecaptchaThreshold(integration.settings, expectedAction);
  if (!Number.isFinite(threshold)) {
    await saveCheck(expectedAction, {
      score,
      success: false,
      errorCodes: ["invalid-threshold"],
      hostname: typeof result?.hostname === "string" ? result.hostname : "",
      reason: "Configured score threshold is invalid",
    });
    return { ok: false, score, error: "Spam check failed" };
  }
  let reason = "Verified";
  if (!result?.success) reason = "Google verification rejected the token";
  else if (!actionMatches) reason = "Action mismatch";
  else if (score === null) reason = "Google response did not include a score";
  else if (score < threshold) reason = "Score below configured threshold";
  const ok = result?.success === true && actionMatches && score !== null && score >= threshold;

  await saveCheck(expectedAction, {
    score,
    success: ok,
    errorCodes: Array.isArray(result?.["error-codes"]) ? result["error-codes"].map(String) : [],
    hostname: typeof result?.hostname === "string" ? result.hostname : "",
    reason,
  });
  return ok ? { ok: true, score } : { ok: false, score, error: "Spam check failed" };
}
