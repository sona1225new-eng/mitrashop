import bcrypt from "bcryptjs";
import { z } from "zod";
import { NextResponse } from "next/server";
import Customer from "../../../../src/models/Customer.js";
import Order from "../../../../src/models/Order.js";
import { connectToDatabase } from "../../../../src/lib/db.js";
import { createCustomerToken, adminCookieOptions } from "../../../../src/lib/adminAuth.js";
import { readJson, validationError } from "../../../../src/lib/http.js";

const schema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("signup"),
    fullName: z.string().trim().min(2).max(120),
    email: z.string().trim().email().max(254),
    mobile: z.string().trim().regex(/^\d{10}$/),
    password: z.string().min(6).max(200),
  }),
  z.object({
    mode: z.literal("login"),
    identifier: z.string().trim().min(3).max(254),
    password: z.string().min(1).max(200),
  }),
  z.object({
    mode: z.literal("legacy"),
    fullName: z.string().trim().min(2).max(120),
    email: z.string().trim().email().max(254),
    mobile: z.string().trim().regex(/^\d{10}$/),
    password: z.string().min(1).max(200),
  }),
]);

const COOKIE_OPTIONS = { ...adminCookieOptions(), secure: process.env.NODE_ENV === "production" };

export async function POST(request) {
  const { data: body, error: bodyError } = await readJson(request);
  if (bodyError) return Response.json({ error: bodyError }, { status: 400 });
  const parsed = schema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);
  try {
    await connectToDatabase();
    const input = parsed.data;
    let customer;
    if (input.mode === "signup") {
      customer = await Customer.findOne({ email: input.email.toLowerCase() });
      if (customer?.passwordHash) return Response.json({ error: "An account with this email already exists." }, { status: 409 });
      if (customer) {
        customer.fullName = input.fullName;
        customer.mobile = input.mobile;
        customer.passwordHash = await bcrypt.hash(input.password, 12);
        await customer.save();
      } else {
        customer = await Customer.create({
          fullName: input.fullName,
          email: input.email.toLowerCase(),
          mobile: input.mobile,
          passwordHash: await bcrypt.hash(input.password, 12),
        });
      }
    } else if (input.mode === "legacy") {
      customer = await Customer.findOne({ email: input.email.toLowerCase() });
      if (!customer) {
        customer = await Customer.create({
          fullName: input.fullName,
          email: input.email.toLowerCase(),
          mobile: input.mobile,
          passwordHash: await bcrypt.hash(input.password, 12),
        });
      } else if (!customer.passwordHash) {
        customer.fullName = input.fullName;
        customer.mobile = input.mobile;
        customer.passwordHash = await bcrypt.hash(input.password, 12);
        await customer.save();
      } else if (!await bcrypt.compare(input.password, customer.passwordHash)) {
        return Response.json({ error: "Customer credentials could not be synchronized." }, { status: 401 });
      }
    } else {
      const identifier = input.identifier.toLowerCase();
      customer = await Customer.findOne(identifier.includes("@")
        ? { email: identifier }
        : { mobile: identifier.replace(/\D/g, "").slice(-10) });
      if (!customer || !customer.passwordHash || !await bcrypt.compare(input.password, customer.passwordHash)) {
        return Response.json({ error: "Invalid email/mobile or password." }, { status: 401 });
      }
    }

    await Order.updateMany(
      { user: null, "customer.email": customer.email },
      { $set: { user: customer._id } },
    );
    const token = await createCustomerToken(customer);
    const response = NextResponse.json({
      ok: true,
      customer: { id: String(customer._id), fullName: customer.fullName, email: customer.email, mobile: customer.mobile },
    });
    response.cookies.set("mitra_customer_session", token, COOKIE_OPTIONS);
    return response;
  } catch (error) {
    console.error("Customer authentication failed:", error);
    return Response.json({ error: error.message || "Customer authentication is unavailable." }, { status: 503 });
  }
}
