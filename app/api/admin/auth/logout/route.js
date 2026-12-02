import { NextResponse } from "next/server";
import { requireAdminApi } from "../../../../../src/lib/adminAuth.js";

export async function POST() {
  const authError = await requireAdminApi();
  if (authError) return authError;
  const response = NextResponse.json({ ok: true });
  response.cookies.set("mitra_admin_session", "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}
