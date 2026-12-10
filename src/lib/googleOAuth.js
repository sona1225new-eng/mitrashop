import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { getSiteOrigin } from "./seo.js";

const GOOGLE_CALLBACK_PATH = "/api/customer/auth/google/callback";
const GOOGLE_JWKS = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));

export function createGoogleOAuthChallenge() {
  const state = randomBytes(32).toString("base64url");
  const nonce = randomBytes(32).toString("base64url");
  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  return { state, nonce, verifier, challenge };
}

function hasMatchingValue(expected, actual) {
  if (typeof expected !== "string" || typeof actual !== "string" || !expected || !actual) return false;
  const expectedBytes = Buffer.from(expected);
  const actualBytes = Buffer.from(actual);
  return expectedBytes.length === actualBytes.length && timingSafeEqual(expectedBytes, actualBytes);
}

export function hasMatchingOAuthState(expected, actual) {
  return hasMatchingValue(expected, actual);
}

export function sanitizeGoogleReturnPath(value) {
  if (
    typeof value !== "string"
    || value.length > 2048
    || !value.startsWith("/")
    || value.startsWith("//")
    || value.includes("\\")
    || /[\u0000-\u001f\u007f]/.test(value)
  ) {
    return "/account";
  }
  const base = "https://mitra-shop.invalid";
  if (!URL.canParse(value, base)) return "/account";
  const url = new URL(value, base);
  if (url.origin !== base) return "/account";
  return `${url.pathname}${url.search}${url.hash}`;
}

export function encodeGoogleReturnPath(value) {
  return Buffer.from(sanitizeGoogleReturnPath(value)).toString("base64url");
}

export function decodeGoogleReturnPath(value) {
  if (typeof value !== "string" || !/^[A-Za-z0-9_-]*$/.test(value)) return "/account";
  return sanitizeGoogleReturnPath(Buffer.from(value, "base64url").toString("utf8"));
}

export function getGoogleSiteOrigin(requestUrl) {
  const incomingUrl = new URL(requestUrl);
  if (incomingUrl.hostname === "localhost" && incomingUrl.port === "3000") {
    return "http://localhost:3000";
  }
  return getSiteOrigin();
}

export function getGoogleCallbackUrl(requestUrl) {
  return new URL(GOOGLE_CALLBACK_PATH, `${getGoogleSiteOrigin(requestUrl)}/`).toString();
}

export async function verifyGoogleIdentityToken(idToken, clientId, expectedNonce) {
  const { payload } = await jwtVerify(idToken, GOOGLE_JWKS, {
    algorithms: ["RS256"],
    audience: clientId,
    issuer: ["https://accounts.google.com", "accounts.google.com"],
  });
  if (!hasMatchingValue(expectedNonce, payload.nonce)) {
    throw new Error("Google identity token nonce did not match.");
  }
  if (
    typeof payload.sub !== "string"
    || !payload.sub
    || typeof payload.email !== "string"
    || !payload.email_verified
    || typeof payload.email_verified !== "boolean"
    || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email)
  ) {
    throw new Error("Google did not return a verified customer email.");
  }
  return payload;
}
