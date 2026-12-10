import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import Customer from "../../../../../../src/models/Customer.js";
import Order from "../../../../../../src/models/Order.js";
import { adminCookieOptions, createCustomerToken } from "../../../../../../src/lib/adminAuth.js";
import { connectToDatabase } from "../../../../../../src/lib/db.js";
import { getIntegrationProvider } from "../../../../../../src/lib/integrations.js";
import {
  decodeGoogleReturnPath,
  getGoogleCallbackUrl,
  getGoogleSiteOrigin,
  hasMatchingOAuthState,
  sanitizeGoogleReturnPath,
  verifyGoogleIdentityToken,
} from "../../../../../../src/lib/googleOAuth.js";
import { notifyWelcomeCustomer } from "../../../../../../src/lib/notifications.js";

const CALLBACK_PATH = "/api/customer/auth/google/callback";
const TRANSIENT_COOKIES = [
  "mitra_google_oauth_state",
  "mitra_google_oauth_nonce",
  "mitra_google_oauth_verifier",
  "mitra_google_oauth_return_to",
];
const TRANSIENT_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: CALLBACK_PATH,
  maxAge: 0,
};

class GoogleAccountLinkError extends Error {}

function finishGoogleSignIn(requestUrl, returnTo, errorCode = "") {
  const destinationPath = errorCode ? "/login" : sanitizeGoogleReturnPath(returnTo);
  const destination = new URL(destinationPath, `${getGoogleSiteOrigin(requestUrl)}/`);
  if (errorCode) destination.searchParams.set("googleError", errorCode);
  const response = NextResponse.redirect(destination);
  response.headers.set("Cache-Control", "no-store");
  for (const name of TRANSIENT_COOKIES) {
    response.cookies.set(name, "", TRANSIENT_COOKIE_OPTIONS);
  }
  return response;
}

function safeGooglePhotoUrl(value) {
  if (typeof value !== "string" || value.length > 2048) return "";
  if (!URL.canParse(value)) return "";
  const url = new URL(value);
  return url.protocol === "https:"
    && (url.hostname === "googleusercontent.com" || url.hostname.endsWith(".googleusercontent.com"))
    ? url.toString()
    : "";
}

function customerName(identity) {
  const name = typeof identity.name === "string" ? identity.name.trim().slice(0, 120) : "";
  return name || identity.email.split("@")[0].slice(0, 120) || "Google Customer";
}

async function linkCustomerToGoogle({ email, googleId, fullName, profilePhotoUrl }) {
  const findGoogleCustomer = async () => Customer.findOne({ googleId });
  const checkGoogleCustomer = (customer) => {
    if (customer && customer.email !== email) throw new GoogleAccountLinkError("Google account email does not match.");
    return customer;
  };
  const linkExistingCustomer = async (customer) => {
    if (customer.googleId && customer.googleId !== googleId) {
      throw new GoogleAccountLinkError("Customer account is linked to another Google account.");
    }
    const values = { googleId };
    if (profilePhotoUrl) values.profilePhotoUrl = profilePhotoUrl;
    const linked = await Customer.findOneAndUpdate(
      {
        _id: customer._id,
        $or: [
          { googleId: { $exists: false } },
          { googleId: null },
          { googleId: "" },
          { googleId },
        ],
      },
      { $set: values },
      { new: true, runValidators: true },
    );
    if (linked) return linked;
    const concurrentLink = checkGoogleCustomer(await findGoogleCustomer());
    if (concurrentLink) return concurrentLink;
    throw new GoogleAccountLinkError("Customer account could not be linked.");
  };

  const existingGoogleCustomer = checkGoogleCustomer(await findGoogleCustomer());
  if (existingGoogleCustomer) {
    if (profilePhotoUrl && profilePhotoUrl !== existingGoogleCustomer.profilePhotoUrl) {
      existingGoogleCustomer.profilePhotoUrl = profilePhotoUrl;
      await existingGoogleCustomer.save();
    }
    return { customer: existingGoogleCustomer, created: false };
  }

  const existingEmailCustomer = await Customer.findOne({ email });
  if (existingEmailCustomer) {
    return { customer: await linkExistingCustomer(existingEmailCustomer), created: false };
  }

  try {
    const customer = await Customer.create({
      fullName,
      email,
      mobile: "",
      passwordHash: "",
      googleId,
      profilePhotoUrl,
    });
    return { customer, created: true };
  } catch (error) {
    if (error?.code !== 11000) throw error;
    const concurrentGoogleCustomer = checkGoogleCustomer(await findGoogleCustomer());
    if (concurrentGoogleCustomer) return { customer: concurrentGoogleCustomer, created: false };
    const concurrentEmailCustomer = await Customer.findOne({ email });
    if (concurrentEmailCustomer) {
      return { customer: await linkExistingCustomer(concurrentEmailCustomer), created: false };
    }
    throw error;
  }
}

export async function GET(request) {
  const cookieStore = await cookies();
  const storedState = cookieStore.get("mitra_google_oauth_state")?.value || "";
  const expectedNonce = cookieStore.get("mitra_google_oauth_nonce")?.value || "";
  const verifier = cookieStore.get("mitra_google_oauth_verifier")?.value || "";
  const returnTo = decodeGoogleReturnPath(cookieStore.get("mitra_google_oauth_return_to")?.value || "");

  const clearAndRedirect = (errorCode = "") => finishGoogleSignIn(request.url, returnTo, errorCode);
  const params = new URL(request.url).searchParams;
  if (params.has("error")) return clearAndRedirect("cancelled");
  const code = params.get("code") || "";
  if (
    !hasMatchingOAuthState(storedState, params.get("state"))
    || !expectedNonce
    || !verifier
    || !code
    || code.length > 4096
  ) {
    return clearAndRedirect("state");
  }

  try {
    const integration = await getIntegrationProvider("googleSignIn");
    if (!integration.enabled || !integration.configured) return clearAndRedirect("disabled");

    const callbackUrl = getGoogleCallbackUrl(request.url);
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: integration.values.clientId,
        client_secret: integration.values.clientSecret,
        redirect_uri: callbackUrl,
        grant_type: "authorization_code",
        code_verifier: verifier,
      }),
      signal: AbortSignal.timeout(10000),
      cache: "no-store",
    });
    const tokenData = await tokenResponse.json();
    if (!tokenResponse.ok || typeof tokenData.id_token !== "string") {
      return clearAndRedirect("failed");
    }

    const identity = await verifyGoogleIdentityToken(
      tokenData.id_token,
      integration.values.clientId,
      expectedNonce,
    );
    const email = identity.email.toLowerCase();
    const profilePhotoUrl = safeGooglePhotoUrl(identity.picture);
    await connectToDatabase();
    const { customer, created } = await linkCustomerToGoogle({
      email,
      googleId: identity.sub,
      fullName: customerName({ ...identity, email }),
      profilePhotoUrl,
    });

    await Order.updateMany(
      { user: null, "customer.email": customer.email },
      { $set: { user: customer._id } },
    );
    if (created) await notifyWelcomeCustomer(customer);

    const response = NextResponse.redirect(
      new URL(returnTo, `${getGoogleSiteOrigin(request.url)}/`),
    );
    response.headers.set("Cache-Control", "no-store");
    response.cookies.set(
      "mitra_customer_session",
      await createCustomerToken(customer),
      adminCookieOptions(),
    );
    for (const name of TRANSIENT_COOKIES) {
      response.cookies.set(name, "", TRANSIENT_COOKIE_OPTIONS);
    }
    return response;
  } catch (error) {
    console.error("Google customer sign-in failed:", error?.name || "Unknown error");
    return clearAndRedirect(error instanceof GoogleAccountLinkError ? "account" : "failed");
  }
}
