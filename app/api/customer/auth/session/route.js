import Customer from "../../../../../src/models/Customer.js";
import { connectToDatabase } from "../../../../../src/lib/db.js";
import { getCustomerSession } from "../../../../../src/lib/adminAuth.js";

export async function GET() {
  const session = await getCustomerSession();
  if (!session) return Response.json({ error: "Customer login required." }, { status: 401 });
  try {
    await connectToDatabase();
    const customer = await Customer.findById(session.sub).select("fullName email mobile profilePhotoUrl").lean();
    if (!customer) return Response.json({ error: "Customer account was not found." }, { status: 401 });
    return Response.json({
      customer: {
        id: String(customer._id),
        fullName: customer.fullName,
        email: customer.email,
        mobile: customer.mobile,
        profilePhotoUrl: customer.profilePhotoUrl || "",
      },
    });
  } catch (error) {
    console.error("Customer session could not be loaded:", error);
    return Response.json({ error: error.message || "Could not load the customer session." }, { status: 503 });
  }
}
