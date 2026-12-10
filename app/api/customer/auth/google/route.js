import { NextResponse } from "next/server";
import { getIntegrationProvider } from "../../../../../src/lib/integrations.js";
import {
  createGoogleOAuthChallenge,
  encodeGoogleReturnPath,
  getGoogleCallbackUrl,
} from "../../../../../src/lib/googleOAuth.js";

const CALLBACK_PATH = "/api/customer/auth/google/callback";
const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: CALLBACK_PATH,
  maxAge: 600,
};

export async function GET(request) {
  try {
    const integration = await getIntegrationProvider("googleSignIn");
    if (!integration.enabled || !integration.configured) {
      return Response.json({ error: "Google Sign-In is disabled or not configured." }, { status: 404 });
    }

    const { state, nonce, verifier, challenge } = createGoogleOAuthChallenge();
    const callbackUrl = getGoogleCallbackUrl(request.url);
    const authorizationUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    authorizationUrl.search = new URLSearchParams({
      client_id: integration.values.clientId,
      redirect_uri: callbackUrl,
      response_type: "code",
      scope: "openid email profile",
      state,
      nonce,
      code_challenge: challenge,
      code_challenge_method: "S256",
      prompt: "select_account",
    }).toString();

    const response = NextResponse.redirect(authorizationUrl);
    response.headers.set("Cache-Control", "no-store");
    response.cookies.set("mitra_google_oauth_state", state, COOKIE_OPTIONS);
    response.cookies.set("mitra_google_oauth_nonce", nonce, COOKIE_OPTIONS);
    response.cookies.set("mitra_google_oauth_verifier", verifier, COOKIE_OPTIONS);
    response.cookies.set(
      "mitra_google_oauth_return_to",
      encodeGoogleReturnPath(request.nextUrl.searchParams.get("redirect")),
      COOKIE_OPTIONS,
    );
    return response;
  } catch (error) {
    console.error("Could not start Google Sign-In:", error?.name || "Unknown error");
    return Response.json({ error: "Google Sign-In is currently unavailable." }, { status: 503 });
  }
}
