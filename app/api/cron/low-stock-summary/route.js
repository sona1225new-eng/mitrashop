import { databaseError } from "../../../../src/lib/http.js";
import { sendLowStockSummaryEmail } from "../../../../src/lib/lowStockSummary.js";

export async function GET(request) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) {
    return Response.json({ error: "CRON_SECRET is not configured." }, { status: 503 });
  }
  if (request.headers.get("authorization") !== `Bearer ${cronSecret}`) {
    return Response.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    const result = await sendLowStockSummaryEmail();
    return Response.json(result, { status: result.status || 200 });
  } catch (error) {
    return databaseError(error);
  }
}
