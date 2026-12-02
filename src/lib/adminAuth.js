import { jwtVerify, SignJWT } from "jose";
import { cookies } from "next/headers";

export const ADMIN_COOKIE = "mitra_admin_session";
const SESSION_SECONDS = 60 * 60 * 12;

function signingKey() {
  const secret = process.env.ADMIN_JWT_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("ADMIN_JWT_SECRET must be set to at least 32 characters in .env.local.");
  }
  return new TextEncoder().encode(secret);
}

export async function createAdminToken(admin) {
  return new SignJWT({ email: admin.email, role: "admin" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(admin._id))
    .setIssuedAt()
    .setExpirationTime(`${SESSION_SECONDS}s`)
    .sign(signingKey());
}

export async function verifyAdminToken(token) {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, signingKey());
    return payload.role === "admin" && payload.sub ? payload : null;
  } catch {
    return null;
  }
}

export async function createCustomerToken(customer) {
  return new SignJWT({ email: customer.email, role: "customer" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(customer._id))
    .setIssuedAt()
    .setExpirationTime(`${SESSION_SECONDS}s`)
    .sign(signingKey());
}

export async function verifyCustomerToken(token) {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, signingKey());
    return payload.role === "customer" && payload.sub ? payload : null;
  } catch {
    return null;
  }
}

export async function getCustomerSession() {
  const store = await cookies();
  return verifyCustomerToken(store.get("mitra_customer_session")?.value);
}

export async function getAdminSession() {
  const store = await cookies();
  return verifyAdminToken(store.get(ADMIN_COOKIE)?.value);
}

export async function requireAdminApi() {
  const session = await getAdminSession();
  if (!session) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  return null;
}

export function adminCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_SECONDS,
  };
}
