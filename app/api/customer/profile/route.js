import { z } from "zod";
import { NextResponse } from "next/server";
import Customer from "../../../../src/models/Customer.js";
import { connectToDatabase } from "../../../../src/lib/db.js";
import { adminCookieOptions, createCustomerToken, getCustomerSession } from "../../../../src/lib/adminAuth.js";
import { readJson, validationError } from "../../../../src/lib/http.js";

const profileSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254),
  mobile: z.string().trim().regex(/^\d{10}$/),
});

export async function PATCH(request) {
  const session = await getCustomerSession();
  if (!session) return Response.json({ error: "Customer login required." }, { status: 401 });
  const { data: body, error: bodyError } = await readJson(request);
  if (bodyError) return Response.json({ error: bodyError }, { status: 400 });
  const parsed = profileSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);
  try {
    await connectToDatabase();
    const existing = await Customer.findOne({ email: parsed.data.email.toLowerCase(), _id: { $ne: session.sub } });
    if (existing) return Response.json({ error: "That email is already used by another account." }, { status: 409 });
    const customer = await Customer.findByIdAndUpdate(session.sub, {
      ...parsed.data,
      email: parsed.data.email.toLowerCase(),
    }, { new: true, runValidators: true });
    if (!customer) return Response.json({ error: "Customer account was not found." }, { status: 404 });
    const response = NextResponse.json({ ok: true });
    response.cookies.set("mitra_customer_session", await createCustomerToken(customer), adminCookieOptions());
    return response;
  } catch (error) {
    console.error("Customer profile update failed:", error);
    return Response.json({ error: error.message || "Could not update your profile." }, { status: 503 });
  }
}
