import assert from "node:assert/strict";
import test from "node:test";
import {
  decryptIntegrationSecret,
  encryptIntegrationSecret,
  getRecaptchaThreshold,
  isIntegrationEncryptionKeyConfigured,
  isRecaptchaFormEnabled,
  RECAPTCHA_DEFAULT_SETTINGS,
  resolveIntegrationEnabled,
} from "../src/lib/integrations.js";

test("integration secrets are authenticated ciphertext and require the encryption key", () => {
  const originalKey = process.env.INTEGRATION_ENCRYPTION_KEY;
  const secret = "private-provider-secret";
  process.env.INTEGRATION_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("base64url");
  try {
    const encrypted = encryptIntegrationSecret(secret);
    assert.match(encrypted, /^enc:v1:/);
    assert.equal(encrypted.includes(secret), false);
    assert.equal(decryptIntegrationSecret(encrypted), secret);

    process.env.INTEGRATION_ENCRYPTION_KEY = Buffer.alloc(32, 8).toString("base64url");
    assert.throws(() => decryptIntegrationSecret(encrypted), /cannot be decrypted/);
  } finally {
    if (originalKey === undefined) delete process.env.INTEGRATION_ENCRYPTION_KEY;
    else process.env.INTEGRATION_ENCRYPTION_KEY = originalKey;
  }
});

test("integration encryption key accepts either documented environment name", () => {
  const originalKey = process.env.INTEGRATION_ENCRYPTION_KEY;
  const originalKeys = process.env.INTEGRATIONS_ENCRYPTION_KEY;
  delete process.env.INTEGRATION_ENCRYPTION_KEY;
  delete process.env.INTEGRATIONS_ENCRYPTION_KEY;
  try {
    assert.equal(isIntegrationEncryptionKeyConfigured(), false);
    assert.throws(
      () => encryptIntegrationSecret("private-provider-secret"),
      /Server पर encryption key सेट नहीं है/,
    );
    process.env.INTEGRATIONS_ENCRYPTION_KEY = Buffer.alloc(32, 3).toString("base64url");
    assert.equal(isIntegrationEncryptionKeyConfigured(), true);
  } finally {
    if (originalKey === undefined) delete process.env.INTEGRATION_ENCRYPTION_KEY;
    else process.env.INTEGRATION_ENCRYPTION_KEY = originalKey;
    if (originalKeys === undefined) delete process.env.INTEGRATIONS_ENCRYPTION_KEY;
    else process.env.INTEGRATIONS_ENCRYPTION_KEY = originalKeys;
  }
});

test("saved integration switches override defaults while legacy environment setups stay enabled", () => {
  assert.equal(resolveIntegrationEnabled(false, true, true), false);
  assert.equal(resolveIntegrationEnabled(true, false, false), true);
  assert.equal(resolveIntegrationEnabled(undefined, true, false), true);
  assert.equal(resolveIntegrationEnabled(undefined, undefined, true), true);
  assert.equal(resolveIntegrationEnabled(undefined, undefined, false), false);
});

test("reCAPTCHA form switches and thresholds are resolved from stored settings", () => {
  const settings = {
    ...RECAPTCHA_DEFAULT_SETTINGS,
    enabled: true,
    forms: { ...RECAPTCHA_DEFAULT_SETTINGS.forms, customerSignup: false },
    thresholds: { adminLogin: 0.08, customerForms: 0.42 },
  };
  assert.equal(isRecaptchaFormEnabled(settings, "admin_login"), true);
  assert.equal(isRecaptchaFormEnabled(settings, "signup"), false);
  assert.equal(isRecaptchaFormEnabled({ ...settings, enabled: false }, "contact"), false);
  assert.equal(getRecaptchaThreshold(settings, "admin_login"), 0.08);
  assert.equal(getRecaptchaThreshold(settings, "checkout"), 0.42);
  assert.equal(getRecaptchaThreshold(settings, "unexpected"), null);
});
