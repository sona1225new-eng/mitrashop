import mongoose from "mongoose";
import { requireAdminApi } from "../../../../../../src/lib/adminAuth.js";
import { connectToDatabase } from "../../../../../../src/lib/db.js";
import { resendEmailLog } from "../../../../../../src/lib/email.js";
import { databaseError } from "../../../../../../src/lib/http.js";

export async function POST(request, context) {
  const authError = await requireAdminApi();
  if (authError) return authError;

  try {
    await connectToDatabase();
    const { id } = await context.params;
    if (!mongoose.isValidObjectId(id)) {
      return Response.json({ error: "Invalid email log id." }, { status: 400 });
    }
    const result = await resendEmailLog(id);
    if (!result.ok) {
      return Response.json({ error: result.error || "Could not resend email." }, { status: 502 });
    }
    return Response.json({ ok: true, item: result.item });
  } catch (error) {
    return databaseError(error);
  }
}
