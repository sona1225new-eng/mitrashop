import { requireAdminApi } from "../../../../../src/lib/adminAuth.js";
import { databaseError } from "../../../../../src/lib/http.js";
import { sendLowStockSummaryEmail } from "../../../../../src/lib/lowStockSummary.js";

export async function POST() {
  const authError = await requireAdminApi();
  if (authError) return authError;

  try {
    const result = await sendLowStockSummaryEmail();
    return Response.json(result, { status: result.status || 200 });
  } catch (error) {
    return databaseError(error);
  }
}
