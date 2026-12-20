import { z } from "zod";
import { requireAdminApi } from "../../../../src/lib/adminAuth.js";
import { connectToDatabase } from "../../../../src/lib/db.js";
import {
  clearIntegrationSettingsCache,
  getIntegrationAdminView,
  getRecaptchaRecentChecks,
  INTEGRATION_PROVIDERS,
  encryptIntegrationSecret,
  isIntegrationEncryptionKeyConfigured,
} from "../../../../src/lib/integrations.js";
import { revalidateStorefront } from "../../../../src/lib/revalidateStorefront.js";
import { databaseError, readJson, validationError } from "../../../../src/lib/http.js";
import { createDefaultSeoSettings } from "../../../../src/lib/seoDefaults.js";
import IntegrationSettings from "../../../../src/models/IntegrationSettings.js";
import SeoSettings from "../../../../src/models/SeoSettings.js";

const providerKeySchema = z.string().refine(
  (key) => Object.prototype.hasOwnProperty.call(INTEGRATION_PROVIDERS, key),
  "Unknown integration provider.",
);

const settingsSchema = z.object({
  provider: providerKeySchema,
  enabled: z.boolean(),
  values: z.record(z.string(), z.string().max(4096)).default({}),
  clearFields: z.array(z.string()).default([]),
  recaptchaSettings: z.object({
    forms: z.object({
      adminLogin: z.boolean(),
      customerLogin: z.boolean(),
      customerSignup: z.boolean(),
      contactForm: z.boolean(),
      newsletter: z.boolean(),
      checkout: z.boolean(),
    }),
    thresholds: z.object({
      adminLogin: z.number().min(0).max(1),
      customerForms: z.number().min(0).max(1),
    }),
    retryOnFirstFailure: z.boolean(),
  }).optional(),
});

function createSeoInsertDefaults() {
  const defaults = createDefaultSeoSettings();
  return {
    key: "global",
    siteTitle: defaults.siteTitle,
    defaultDescription: defaults.defaultDescription,
    defaultShareImage: defaults.defaultShareImage,
    pages: defaults.pages,
  };
}

function validateIntegrationValue(provider, field, value) {
  if (!value) return "";
  if (provider === "googleAnalytics" && field === "measurementId" && !/^G-[A-Z0-9]{6,20}$/i.test(value)) {
    return "Enter a valid GA4 Measurement ID.";
  }
  if (provider === "searchConsole" && field === "verificationCode" && value.length > 256) {
    return "Search Console verification values must be 256 characters or fewer.";
  }
  if (provider === "resend" && field === "from" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
    return "Enter a valid Resend from address.";
  }
  if (provider === "googleSignIn" && field === "clientId" && !/^[0-9]+-[A-Za-z0-9_-]+\.apps\.googleusercontent\.com$/.test(value)) {
    return "Enter a valid Google OAuth web Client ID.";
  }
  return "";
}

export async function GET() {
  const authError = await requireAdminApi();
  if (authError) return authError;
  try {
    const [providers, recaptchaChecks] = await Promise.all([
      getIntegrationAdminView(),
      getRecaptchaRecentChecks(),
    ]);
    return Response.json({
      providers,
      recaptchaChecks,
      encryptionKeyAvailable: isIntegrationEncryptionKeyConfigured(),
    });
  } catch (error) {
    return databaseError(error);
  }
}

export async function PUT(request) {
  const authError = await requireAdminApi();
  if (authError) return authError;

  const { data: body, error: bodyError } = await readJson(request);
  if (bodyError) return Response.json({ error: bodyError }, { status: 400 });
  const parsed = settingsSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);
  if (parsed.data.provider === "recaptcha" && !parsed.data.recaptchaSettings) {
    return Response.json({ error: "reCAPTCHA settings are required." }, { status: 400 });
  }

  const definition = INTEGRATION_PROVIDERS[parsed.data.provider];
  const allowedFields = new Map(definition.fields.map((field) => [field.key, field]));
  if (Object.keys(parsed.data.values).some((field) => !allowedFields.has(field))
    || parsed.data.clearFields.some((field) => !allowedFields.get(field)?.secret)) {
    return Response.json({ error: "Unknown or non-secret integration field." }, { status: 400 });
  }
  for (const [field, rawValue] of Object.entries(parsed.data.values)) {
    const issue = validateIntegrationValue(parsed.data.provider, field, rawValue.trim());
    if (issue) return Response.json({ error: issue }, { status: 400 });
  }
  const secretNeedsEncryption = Object.entries(parsed.data.values).some(([fieldKey, rawValue]) => (
    allowedFields.get(fieldKey).secret
    && rawValue.trim()
    && !parsed.data.clearFields.includes(fieldKey)
  ));
  if (secretNeedsEncryption && !isIntegrationEncryptionKeyConfigured()) {
    return Response.json({
      error: "Server पर encryption key सेट नहीं है. Set a valid INTEGRATION_ENCRYPTION_KEY.",
    }, { status: 503 });
  }

  try {
    await connectToDatabase();
    const set = { [`providers.${parsed.data.provider}.enabled`]: parsed.data.enabled };
    set[`providers.${parsed.data.provider}.updatedAt`] = new Date();
    if (parsed.data.provider === "recaptcha") {
      set["providers.recaptcha.settings"] = {
        ...parsed.data.recaptchaSettings,
        enabled: parsed.data.enabled,
      };
    }
    const unset = {};
    const seoSet = {};
    const clearFields = new Set(parsed.data.clearFields);

    for (const [fieldKey, rawValue] of Object.entries(parsed.data.values)) {
      if (clearFields.has(fieldKey)) continue;
      const field = allowedFields.get(fieldKey);
      const value = rawValue.trim();
      if (field.secret) {
        if (value) set[`providers.${parsed.data.provider}.values.${fieldKey}`] = encryptIntegrationSecret(value);
      } else if (field.seoField) {
        seoSet[field.seoField] = value;
      } else {
        set[`providers.${parsed.data.provider}.values.${fieldKey}`] = value;
      }
    }

    for (const fieldKey of parsed.data.clearFields) {
      unset[`providers.${parsed.data.provider}.values.${fieldKey}`] = "";
    }

    await IntegrationSettings.findOneAndUpdate(
      { key: "global" },
      { $set: set, ...(Object.keys(unset).length ? { $unset: unset } : {}) },
      { upsert: true, new: true },
    );

    if (Object.keys(seoSet).length) {
      const defaults = createSeoInsertDefaults();
      await SeoSettings.findOneAndUpdate(
        { key: "global" },
        { $set: seoSet, $setOnInsert: defaults },
        { upsert: true, new: true },
      );
    }

    clearIntegrationSettingsCache();
    revalidateStorefront();
    const [providers, recaptchaChecks] = await Promise.all([
      getIntegrationAdminView(),
      getRecaptchaRecentChecks(),
    ]);
    return Response.json({ providers, recaptchaChecks });
  } catch (error) {
    return databaseError(error);
  }
}
