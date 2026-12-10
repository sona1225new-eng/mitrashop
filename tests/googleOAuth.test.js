import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import {
  createGoogleOAuthChallenge,
  decodeGoogleReturnPath,
  encodeGoogleReturnPath,
  getGoogleCallbackUrl,
  hasMatchingOAuthState,
  sanitizeGoogleReturnPath,
} from "../src/lib/googleOAuth.js";

test("Google OAuth state must match exactly", () => {
  assert.equal(hasMatchingOAuthState("state-value", "state-value"), true);
  assert.equal(hasMatchingOAuthState("state-value", "different"), false);
  assert.equal(hasMatchingOAuthState("state-value", ""), false);
  assert.equal(hasMatchingOAuthState(null, "state-value"), false);
});

test("Google OAuth return paths stay on the storefront", () => {
  assert.equal(sanitizeGoogleReturnPath("/account?tab=orders"), "/account?tab=orders");
  assert.equal(sanitizeGoogleReturnPath("//example.com"), "/account");
  assert.equal(sanitizeGoogleReturnPath("/\\example.com"), "/account");
  assert.equal(sanitizeGoogleReturnPath("https://example.com"), "/account");
  assert.equal(decodeGoogleReturnPath(encodeGoogleReturnPath("/cart")), "/cart");
  assert.equal(decodeGoogleReturnPath("not-a-valid-cookie!"), "/account");
});

test("Google PKCE challenge is derived from the verifier", () => {
  const { state, nonce, verifier, challenge } = createGoogleOAuthChallenge();
  assert.match(state, /^[A-Za-z0-9_-]{43}$/);
  assert.match(nonce, /^[A-Za-z0-9_-]{43}$/);
  assert.match(verifier, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(challenge, createHash("sha256").update(verifier).digest("base64url"));
});

test("Google callback URL uses the registered local and production origins", () => {
  const previousOrigin = process.env.NEXT_PUBLIC_SITE_URL;
  process.env.NEXT_PUBLIC_SITE_URL = "https://shop.example/base";
  try {
    assert.equal(
      getGoogleCallbackUrl("http://localhost:3000/api/customer/auth/google"),
      "http://localhost:3000/api/customer/auth/google/callback",
    );
    assert.equal(
      getGoogleCallbackUrl("https://preview.example/api/customer/auth/google"),
      "https://shop.example/api/customer/auth/google/callback",
    );
  } finally {
    if (previousOrigin === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
    else process.env.NEXT_PUBLIC_SITE_URL = previousOrigin;
  }
});
