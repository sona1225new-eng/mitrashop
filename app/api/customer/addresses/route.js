import { z } from "zod";
import Customer from "../../../../src/models/Customer.js";
import { connectToDatabase } from "../../../../src/lib/db.js";
import { getCustomerSession } from "../../../../src/lib/adminAuth.js";
import { readJson, validationError } from "../../../../src/lib/http.js";

const coordinate = (minimum, maximum) => z.preprocess(
  (value) => value === "" || value === undefined || value === null ? null : Number(value),
  z.number().min(minimum).max(maximum).nullable(),
);

const addressSchema = z.object({
  label: z.enum(["Home", "Work", "Other"]).default("Home"),
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().or(z.literal("")).optional().default(""),
  mobile: z.string().trim().regex(/^\d{10}$/),
  address: z.string().trim().min(5).max(300),
  landmark: z.string().trim().max(200).optional().default(""),
  city: z.string().trim().min(2).max(100),
  state: z.string().trim().min(2).max(100),
  pincode: z.string().trim().regex(/^\d{6}$/),
  lat: coordinate(-90, 90).optional().nullable().default(null),
  lng: coordinate(-180, 180).optional().nullable().default(null),
  isDefault: z.boolean().optional().default(false),
});

const addressIdSchema = z.string().trim().min(1);

function serializeAddresses(customer) {
  return customer.addresses.map((address) => {
    const { _id, ...fields } = address.toObject();
    return { ...fields, id: String(_id) };
  });
}

async function loadCustomer() {
  const session = await getCustomerSession();
  if (!session) return null;
  await connectToDatabase();
  return Customer.findById(session.sub);
}

export async function GET() {
  try {
    const customer = await loadCustomer();
    if (!customer) return Response.json({ error: "Customer login required." }, { status: 401 });
    return Response.json({ items: serializeAddresses(customer) });
  } catch (error) {
    console.error("Customer addresses could not be loaded:", error);
    return Response.json({ error: error.message || "Could not load saved addresses." }, { status: 503 });
  }
}

export async function POST(request) {
  const { data: body, error: bodyError } = await readJson(request);
  if (bodyError) return Response.json({ error: bodyError }, { status: 400 });
  const parsed = addressSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);

  try {
    const customer = await loadCustomer();
    if (!customer) return Response.json({ error: "Customer login required." }, { status: 401 });
    const isDefault = parsed.data.isDefault || customer.addresses.length === 0;
    if (isDefault) customer.addresses.forEach((address) => { address.isDefault = false; });
    customer.addresses.push({ ...parsed.data, isDefault });
    await customer.save();
    return Response.json({ items: serializeAddresses(customer) }, { status: 201 });
  } catch (error) {
    console.error("Customer address could not be saved:", error);
    return Response.json({ error: error.message || "Could not save the address." }, { status: 503 });
  }
}

export async function PATCH(request) {
  const { data: body, error: bodyError } = await readJson(request);
  if (bodyError) return Response.json({ error: bodyError }, { status: 400 });
  const schema = z.object({
    id: addressIdSchema,
    address: addressSchema.partial().optional(),
    isDefault: z.boolean().optional(),
  }).refine((value) => value.address || value.isDefault !== undefined, "Address updates are required.");
  const parsed = schema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);

  try {
    const customer = await loadCustomer();
    if (!customer) return Response.json({ error: "Customer login required." }, { status: 401 });
    const savedAddress = customer.addresses.id(parsed.data.id);
    if (!savedAddress) return Response.json({ error: "Saved address was not found." }, { status: 404 });

    const makeDefault = parsed.data.isDefault === true || parsed.data.address?.isDefault === true;
    if (makeDefault) customer.addresses.forEach((address) => { address.isDefault = false; });
    if (parsed.data.address) Object.assign(savedAddress, parsed.data.address);
    if (parsed.data.isDefault !== undefined) savedAddress.isDefault = parsed.data.isDefault;
    if (!customer.addresses.some((address) => address.isDefault) && customer.addresses.length) {
      customer.addresses[0].isDefault = true;
    }

    await customer.save();
    return Response.json({ items: serializeAddresses(customer) });
  } catch (error) {
    console.error("Customer address could not be updated:", error);
    return Response.json({ error: error.message || "Could not update the address." }, { status: 503 });
  }
}

export async function DELETE(request) {
  const { data: body, error: bodyError } = await readJson(request);
  if (bodyError) return Response.json({ error: bodyError }, { status: 400 });
  const parsed = z.object({ id: addressIdSchema }).safeParse(body);
  if (!parsed.success) return validationError(parsed.error);

  try {
    const customer = await loadCustomer();
    if (!customer) return Response.json({ error: "Customer login required." }, { status: 401 });
    const savedAddress = customer.addresses.id(parsed.data.id);
    if (!savedAddress) return Response.json({ error: "Saved address was not found." }, { status: 404 });
    const wasDefault = savedAddress.isDefault;
    customer.addresses.pull({ _id: parsed.data.id });
    if (wasDefault && customer.addresses.length) customer.addresses[0].isDefault = true;
    await customer.save();
    return Response.json({ items: serializeAddresses(customer) });
  } catch (error) {
    console.error("Customer address could not be deleted:", error);
    return Response.json({ error: error.message || "Could not delete the address." }, { status: 503 });
  }
}
