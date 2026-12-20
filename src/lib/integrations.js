import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { connectToDatabase } from "./db.js";
import IntegrationSettings from "../models/IntegrationSettings.js";
import RecaptchaCheck from "../models/RecaptchaCheck.js";
import SeoSettings from "../models/SeoSettings.js";

export const RECAPTCHA_DEFAULT_SETTINGS = {
  enabled: true,
  forms: {
    adminLogin: true,
    customerLogin: true,
    customerSignup: true,
    contactForm: true,
    newsletter: true,
    checkout: true,
  },
  thresholds: { adminLogin: 0.1, customerForms: 0.3 },
  retryOnFirstFailure: true,
};

const CACHE_TTL_MS = 60_000;
let integrationDocumentsCache = null;
let recaptchaSettingsInitialized = false;

export const INTEGRATION_PROVIDERS = {
  recaptcha: {
    label: "Google reCAPTCHA",
    description: "Protect customer and admin forms from automated submissions.",
    fields: [
      {
        key: "siteKey",
        label: "Site key",
        env: "RECAPTCHA_SITE_KEY",
        legacyEnv: "NEXT_PUBLIC_RECAPTCHA_SITE_KEY",
        required: true,
      },
      { key: "secretKey", label: "Secret key", env: "RECAPTCHA_SECRET_KEY", secret: true, required: true },
    ],
  },
  resend: {
    label: "Resend",
    description: "Send transactional and notification emails.",
    defaultEnabled: true,
    fields: [
      { key: "apiKey", label: "API key", env: "RESEND_API_KEY", secret: true, required: true },
      { key: "from", label: "From address", env: "EMAIL_FROM", required: true },
    ],
  },
  cloudinary: {
    label: "Cloudinary",
    description: "Upload product images and customer order-request photos.",
    defaultEnabled: true,
    fields: [
      { key: "cloudName", label: "Cloud name", env: "CLOUDINARY_CLOUD_NAME", required: true },
      { key: "apiKey", label: "API key", env: "CLOUDINARY_API_KEY", required: true },
      { key: "apiSecret", label: "API secret", env: "CLOUDINARY_API_SECRET", secret: true, required: true },
    ],
  },
  googleAnalytics: {
    label: "Google Analytics",
    description: "Load the GA4 tag on storefront pages.",
    defaultEnabled: true,
    fields: [
      { key: "measurementId", label: "GA4 Measurement ID", seoField: "googleAnalyticsId", env: "NEXT_PUBLIC_GA_MEASUREMENT_ID", required: true },
    ],
  },
  searchConsole: {
    label: "Google Search Console",
    description: "Add the Google site-verification metadata.",
    defaultEnabled: true,
    fields: [
      { key: "verificationCode", label: "Verification code", seoField: "googleSearchConsoleCode", env: "GOOGLE_SEARCH_CONSOLE_CODE", required: true },
    ],
  },
  googleSignIn: {
    label: "Google Sign-In",
    description: "Let customers sign in with their verified Google account.",
    fields: [
      { key: "clientId", label: "Client ID", env: "GOOGLE_CLIENT_ID", required: true },
      { key: "clientSecret", label: "Client secret", env: "GOOGLE_CLIENT_SECRET", secret: true, required: true },
    ],
  },
};

function configuredEncryptionKey() {
  return process.env.INTEGRATION_ENCRYPTION_KEY || process.env.INTEGRATIONS_ENCRYPTION_KEY || "";
}

export function isIntegrationEncryptionKeyConfigured() {
  const encoded = configuredEncryptionKey();
  const key = Buffer.from(encoded, "base64url");
  return Boolean(encoded && key.length === 32 && key.toString("base64url") === encoded);
}

function getEncryptionKey() {
  const encoded = configuredEncryptionKey();
  if (!isIntegrationEncryptionKeyConfigured()) {
    throw new Error("Server पर encryption key सेट नहीं है. Set a valid INTEGRATION_ENCRYPTION_KEY.");
  }
  return Buffer.from(encoded, "base64url");
}

export function encryptIntegrationSecret(value) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", getEncryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return `enc:v1:${iv.toString("base64url")}.${cipher.getAuthTag().toString("base64url")}.${ciphertext.toString("base64url")}`;
}

export function decryptIntegrationSecret(value) {
  if (!value) return "";
  const [, ivEncoded, authTagEncoded, encrypted] = value.match(/^enc:v1:([^.]+)\.([^.]+)\.([^.]+)$/) || [];
  if (!ivEncoded || !authTagEncoded || !encrypted) {
    throw new Error("Stored integration secret has an unsupported encryption format.");
  }
  try {
    const decipher = createDecipheriv("aes-256-gcm", getEncryptionKey(), Buffer.from(ivEncoded, "base64url"));
    decipher.setAuthTag(Buffer.from(authTagEncoded, "base64url"));
    return Buffer.concat([
      decipher.update(Buffer.from(encrypted, "base64url")),
      decipher.final(),
    ]).toString("utf8");
  } catch {
    throw new Error("Stored integration secret cannot be decrypted; check INTEGRATION_ENCRYPTION_KEY.");
  }
}

export function getIntegrationEnvironmentValue(field) {
  if (!field?.env) return "";
  return process.env[field.env] || (field.legacyEnv ? process.env[field.legacyEnv] : "") || "";
}

function valueForField(field, storedValues, seoDocument) {
  const saved = storedValues?.[field.key];
  if (saved) {
    return {
      value: field.secret ? decryptIntegrationSecret(saved) : String(saved),
      source: "database",
      hasDatabaseValue: true,
    };
  }
  const seoValue = field.seoField ? seoDocument?.[field.seoField] : "";
  if (seoValue) return { value: String(seoValue), source: "database", hasDatabaseValue: false };
  const environmentValue = getIntegrationEnvironmentValue(field);
  return {
    value: String(environmentValue),
    source: environmentValue ? "environment" : "missing",
    hasDatabaseValue: false,
  };
}

export function resolveIntegrationEnabled(storedEnabled, defaultEnabled, configured) {
  return typeof storedEnabled === "boolean" ? storedEnabled : defaultEnabled ?? configured;
}

function recaptchaSettings(storedProvider) {
  if (!storedProvider?.settings) throw new Error("reCAPTCHA settings are not initialized.");
  return storedProvider.settings;
}

function normalizedRecaptchaSettings(storedProvider) {
  const saved = storedProvider?.settings || {};
  return {
    enabled: typeof saved.enabled === "boolean"
      ? saved.enabled
      : typeof storedProvider?.enabled === "boolean"
        ? storedProvider.enabled
        : RECAPTCHA_DEFAULT_SETTINGS.enabled,
    forms: { ...RECAPTCHA_DEFAULT_SETTINGS.forms, ...saved.forms },
    thresholds: { ...RECAPTCHA_DEFAULT_SETTINGS.thresholds, ...saved.thresholds },
    retryOnFirstFailure: typeof saved.retryOnFirstFailure === "boolean"
      ? saved.retryOnFirstFailure
      : RECAPTCHA_DEFAULT_SETTINGS.retryOnFirstFailure,
  };
}

function providerSettings(providerKey, integrationDocument, seoDocument) {
  const definition = INTEGRATION_PROVIDERS[providerKey];
  if (!definition) throw new Error("Unknown integration provider.");
  const storedProvider = integrationDocument?.providers?.[providerKey] || {};
  const values = {};
  const sources = {};
  const fields = definition.fields.map((field) => {
    const resolved = valueForField(field, storedProvider.values, seoDocument);
    values[field.key] = resolved.value;
    sources[field.key] = resolved.source;
    return {
      key: field.key,
      label: field.label,
      secret: Boolean(field.secret),
      value: field.secret && resolved.value
        ? `••••${resolved.value.slice(-4)}`
        : resolved.value,
      source: resolved.source,
      hasValue: Boolean(resolved.value),
      hasDatabaseValue: resolved.hasDatabaseValue,
    };
  });
  const configured = definition.fields
    .filter((field) => field.required)
    .every((field) => Boolean(values[field.key]));
  const hasAnyValue = Object.values(values).some(Boolean);
  const usesEnvironment = Object.values(sources).includes("environment");
  const settings = providerKey === "recaptcha" ? recaptchaSettings(storedProvider) : undefined;
  return {
    key: providerKey,
    label: definition.label,
    description: definition.description,
    enabled: settings?.enabled ?? resolveIntegrationEnabled(storedProvider.enabled, definition.defaultEnabled, configured),
    configured,
    hasAnyValue,
    usesEnvironment,
    status: settings?.enabled === false || storedProvider.enabled === false
      ? "Disabled"
      : configured ? "Configured" : hasAnyValue ? "Needs setup" : "Not configured",
    values,
    sources,
    fields,
    ...(settings ? { settings } : {}),
  };
}

async function loadIntegrationDocuments(includeSeo = true) {
  if (integrationDocumentsCache && integrationDocumentsCache.expiresAt > Date.now()) {
    return includeSeo
      ? integrationDocumentsCache.documents
      : { ...integrationDocumentsCache.documents, seoDocument: null };
  }
  await connectToDatabase();
  const [integrationDocument, seoDocument] = await Promise.all([
    IntegrationSettings.findOne({ key: "global" }).lean(),
    SeoSettings.findOne({ key: "global" }).lean(),
  ]);
  const documents = { integrationDocument, seoDocument };
  integrationDocumentsCache = { documents, expiresAt: Date.now() + CACHE_TTL_MS };
  return documents;
}

export function clearIntegrationSettingsCache() {
  integrationDocumentsCache = null;
}

async function ensureRecaptchaSettings() {
  if (recaptchaSettingsInitialized) return;
  await connectToDatabase();
  let document = await IntegrationSettings.findOne({ key: "global" }).lean();
  if (!document) {
    await IntegrationSettings.findOneAndUpdate(
      { key: "global" },
      {
        $setOnInsert: {
          key: "global",
          providers: { recaptcha: { enabled: true, settings: RECAPTCHA_DEFAULT_SETTINGS } },
        },
      },
      { upsert: true, new: true },
    );
  } else {
    const storedProvider = document.providers?.recaptcha || {};
    const settings = normalizedRecaptchaSettings(storedProvider);
    if (JSON.stringify(settings) !== JSON.stringify(storedProvider.settings)
      || storedProvider.enabled !== settings.enabled) {
      const set = {
        "providers.recaptcha.enabled": settings.enabled,
        "providers.recaptcha.settings": settings,
      };
      await IntegrationSettings.updateOne(
        { _id: document._id },
        { $set: set },
      );
    }
  }
  recaptchaSettingsInitialized = true;
  clearIntegrationSettingsCache();
}

export async function getIntegrationProvider(providerKey) {
  const definition = INTEGRATION_PROVIDERS[providerKey];
  if (!definition) throw new Error("Unknown integration provider.");
  if (providerKey === "recaptcha") await ensureRecaptchaSettings();
  const documents = await loadIntegrationDocuments(definition.fields.some((field) => field.seoField));
  return providerSettings(providerKey, documents.integrationDocument, documents.seoDocument);
}

export async function getIntegrationAdminView() {
  await ensureRecaptchaSettings();
  const documents = await loadIntegrationDocuments();
  return Object.keys(INTEGRATION_PROVIDERS).map((providerKey) => {
    const provider = providerSettings(providerKey, documents.integrationDocument, documents.seoDocument);
    return {
      key: provider.key,
      label: provider.label,
      description: provider.description,
      enabled: provider.enabled,
      configured: provider.configured,
      hasAnyValue: provider.hasAnyValue,
      usesEnvironment: provider.usesEnvironment,
      status: provider.status,
      fields: provider.fields,
      updatedAt: documents.integrationDocument?.providers?.[providerKey]?.updatedAt || null,
      ...(provider.settings ? { settings: provider.settings } : {}),
    };
  });
}

export async function getRecaptchaRecentChecks(limit = 20) {
  await connectToDatabase();
  return RecaptchaCheck.find({})
    .sort({ createdAt: -1 })
    .limit(limit)
    .select("form score success skipped errorCodes hostname reason createdAt")
    .lean();
}

export function isRecaptchaFormEnabled(settings, action) {
  const formKey = {
    admin_login: "adminLogin",
    login: "customerLogin",
    signup: "customerSignup",
    contact: "contactForm",
    newsletter: "newsletter",
    checkout: "checkout",
  }[action];
  if (!formKey) return false;
  return Boolean(settings?.enabled && settings?.forms?.[formKey]);
}

export function getRecaptchaThreshold(settings, action) {
  if (action === "admin_login") return settings?.thresholds?.adminLogin;
  if (["login", "signup", "contact", "newsletter", "checkout"].includes(action)) {
    return settings?.thresholds?.customerForms;
  }
  return null;
}

export async function getIntegrationToggles() {
  const documents = await loadIntegrationDocuments();
  const analytics = providerSettings("googleAnalytics", documents.integrationDocument, documents.seoDocument);
  const searchConsole = providerSettings("searchConsole", documents.integrationDocument, documents.seoDocument);
  return {
    googleAnalytics: analytics.enabled,
    googleAnalyticsId: analytics.values.measurementId,
    searchConsole: searchConsole.enabled,
    googleSearchConsoleCode: searchConsole.values.verificationCode,
  };
}
