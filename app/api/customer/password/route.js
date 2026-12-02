import bcrypt from "bcryptjs";
import { z } from "zod";
import Customer from "../../../../src/models/Customer.js";
import { connectToDatabase } from "../../../../src/lib/db.js";
import { getCustomerSession } from "../../../../src/lib/adminAuth.js";
import { readJson, validationError } from "../../../../src/lib/http.js";

const passwordSchema = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: z.string().min(6).max(200),
});

export async function PATCH(request) {
  const session = await getCustomerSession();
  if (!session) return Response.json({ error: "Customer login required." }, { status: 401 });
  const { data: body, error: bodyError } = await readJson(request);
  if (bodyError) return Response.json({ error: bodyError }, { status: 400 });
  const parsed = passwordSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);
  try {
    await connectToDatabase();
    const customer = await Customer.findById(session.sub);
    if (!customer || !await bcrypt.compare(parsed.data.currentPassword, customer.passwordHash)) {
      return Response.json({ error: "Current password is incorrect." }, { status: 400 });
    }
    if (parsed.data.currentPassword === parsed.data.newPassword) {
      return Response.json({ error: "New password must differ from the current password." }, { status: 400 });
    }
    customer.passwordHash = await bcrypt.hash(parsed.data.newPassword, 12);
    await customer.save();
    return Response.json({ ok: true });
  } catch (error) {
    console.error("Customer password update failed:", error);
    return Response.json({ error: error.message || "Could not update your password." }, { status: 503 });
  }
}
