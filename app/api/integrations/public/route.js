import { getIntegrationProvider, isRecaptchaFormEnabled } from "../../../../src/lib/integrations.js";

export async function GET(request) {
  try {
    const [recaptcha, googleSignIn] = await Promise.all([
      getIntegrationProvider("recaptcha"),
      getIntegrationProvider("googleSignIn"),
    ]);
    const form = new URL(request.url).searchParams.get("form") || "";
    const enabled = form === "admin_login" && process.env.ADMIN_RECAPTCHA_ENABLED === "false"
      ? false
      : form
      ? isRecaptchaFormEnabled(recaptcha.settings, form)
      : recaptcha.settings.enabled;
    return Response.json({
      recaptcha: {
        enabled,
        siteKey: enabled ? recaptcha.values.siteKey || "" : "",
        retryOnFirstFailure: recaptcha.settings.retryOnFirstFailure,
      },
      googleSignIn: { enabled: googleSignIn.enabled && googleSignIn.configured },
    }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "Integration settings are unavailable." }, { status: 503 });
  }
}
