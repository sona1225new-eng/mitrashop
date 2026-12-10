import { v2 as cloudinary } from "cloudinary";
import { z } from "zod";
import { requireAdminApi } from "../../../../../src/lib/adminAuth.js";
import {
  getIntegrationEnvironmentValue,
  getIntegrationProvider,
  INTEGRATION_PROVIDERS,
} from "../../../../../src/lib/integrations.js";
import { databaseError, readJson, validationError } from "../../../../../src/lib/http.js";

const providerKeySchema = z.string().refine(
  (key) => Object.prototype.hasOwnProperty.call(INTEGRATION_PROVIDERS, key),
  "Unknown integration provider.",
);

const testSchema = z.object({
  provider: providerKeySchema,
  values: z.record(z.string(), z.string().max(4096)).default({}),
  clearFields: z.array(z.string()).default([]),
});

async function testConnection(providerKey, values) {
  if (providerKey === "recaptcha") {
    if (!values.siteKey) return { ok: false, message: "Add the reCAPTCHA site key first." };
    if (!values.secretKey) return { ok: false, message: "Add the reCAPTCHA secret key first." };
    let response;
    let result;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        response = await fetch("https://www.google.com/recaptcha/api/siteverify", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({ secret: values.secretKey, response: "mitra-integration-test" }),
          cache: "no-store",
          signal: AbortSignal.timeout(5000),
        });
        result = await response.json();
        break;
      } catch (error) {
        if (attempt === 1) throw error;
      }
    }
    const invalidSecret = result["error-codes"]?.includes("invalid-input-secret");
    return !response.ok || invalidSecret
      ? { ok: false, message: "Google rejected the reCAPTCHA secret key." }
      : { ok: true, message: "Google accepted the secret key; the site key is configured." };
  }

  if (providerKey === "resend") {
    if (!values.apiKey) return { ok: false, message: "Add the Resend API key first." };
    const response = await fetch("https://api.resend.com/domains", {
      headers: { Authorization: `Bearer ${values.apiKey}` },
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
    return response.ok
      ? { ok: true, message: "Resend API key is valid." }
      : { ok: false, message: "Resend rejected the API key or the connection failed." };
  }

  if (providerKey === "cloudinary") {
    if (!values.cloudName || !values.apiKey || !values.apiSecret) {
      return { ok: false, message: "Complete all Cloudinary credentials first." };
    }
    cloudinary.config({
      cloud_name: values.cloudName,
      api_key: values.apiKey,
      api_secret: values.apiSecret,
    });
    await cloudinary.api.ping();
    return { ok: true, message: "Cloudinary connection succeeded." };
  }

  if (providerKey === "googleAnalytics") {
    if (!/^G-[A-Z0-9]{6,20}$/i.test(values.measurementId || "")) {
      return { ok: false, message: "Enter a valid GA4 Measurement ID (G-XXXXXXXXXX)." };
    }
    const response = await fetch(
      `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(values.measurementId)}`,
      { cache: "no-store", signal: AbortSignal.timeout(10000) },
    );
    return response.ok
      ? { ok: true, message: "Google tag endpoint is reachable and the GA4 Measurement ID format is valid." }
      : { ok: false, message: "Could not reach the Google tag endpoint." };
  }

  if (providerKey === "searchConsole") {
    return values.verificationCode?.trim()
      ? { ok: true, message: "Verification value is configured; confirm ownership in Search Console." }
      : { ok: false, message: "Add the Search Console verification value first." };
  }

  if (providerKey === "googleSignIn") {
    if (!values.clientId || !values.clientSecret) {
      return { ok: false, message: "Add both Google OAuth client credentials first." };
    }
    if (!values.clientId.endsWith(".apps.googleusercontent.com")) {
      return { ok: false, message: "The Client ID does not look like a Google OAuth web client ID." };
    }
    const response = await fetch("https://accounts.google.com/.well-known/openid-configuration", {
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
    return response.ok
      ? { ok: true, message: "Google OAuth endpoint is reachable and the Client ID format is valid; complete a sign-in to verify the secret." }
      : { ok: false, message: "Could not reach Google's OAuth configuration endpoint." };
  }

  return { ok: false, message: "This integration is not supported." };
}

export async function POST(request) {
  const authError = await requireAdminApi();
  if (authError) return authError;

  const { data: body, error: bodyError } = await readJson(request);
  if (bodyError) return Response.json({ error: bodyError }, { status: 400 });
  const parsed = testSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);

  try {
    const provider = await getIntegrationProvider(parsed.data.provider);
    const definition = INTEGRATION_PROVIDERS[parsed.data.provider];
    const allowedFields = new Map(definition.fields.map((field) => [field.key, field]));
    if (Object.keys(parsed.data.values).some((field) => !allowedFields.has(field))
      || parsed.data.clearFields.some((field) => !allowedFields.get(field)?.secret)) {
      return Response.json({ error: "Unknown or non-secret integration field." }, { status: 400 });
    }

    const values = { ...provider.values };
    for (const [field, value] of Object.entries(parsed.data.values)) {
      if (!allowedFields.get(field).secret || value.trim()) values[field] = value.trim();
    }
    for (const field of parsed.data.clearFields) {
      const definitionField = allowedFields.get(field);
      values[field] = getIntegrationEnvironmentValue(definitionField);
    }

    return Response.json(await testConnection(parsed.data.provider, values));
  } catch (error) {
    if (error?.name === "TimeoutError" || error?.name === "AbortError") {
      const message = "The provider connection timed out.";
      return Response.json({ ok: false, error: message, message }, { status: 504 });
    }
    if (error?.name === "MongoServerError" || error?.message?.startsWith("Database is not configured")) {
      return databaseError(error);
    }
    const message = "The provider connection test failed.";
    return Response.json({ ok: false, error: message, message }, { status: 502 });
  }
}
