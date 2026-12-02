import { NextResponse } from "next/server";
import { jwtVerify } from "jose";

const COOKIE_NAME = "mitra_admin_session";

async function hasAdminSession(token) {
  const secret = process.env.ADMIN_JWT_SECRET;
  if (!token || !secret || secret.length < 32) return false;
  try {
    const { payload } = await jwtVerify(token, new TextEncoder().encode(secret));
    return payload.role === "admin" && Boolean(payload.sub);
  } catch {
    return false;
  }
}

export async function proxy(request) {
  const { pathname } = request.nextUrl;
  if (pathname === "/admin/login" || pathname === "/api/admin/auth/login") {
    return NextResponse.next();
  }
  const valid = await hasAdminSession(request.cookies.get(COOKIE_NAME)?.value);
  if (valid) return NextResponse.next();
  if (pathname.startsWith("/api/admin/")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const loginUrl = new URL("/admin/login", request.url);
  loginUrl.searchParams.set("next", pathname);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ["/admin/:path*", "/api/admin/:path*"],
};
