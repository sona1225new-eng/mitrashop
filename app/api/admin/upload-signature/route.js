import { v2 as cloudinary } from "cloudinary";
import { requireAdminApi } from "../../../../src/lib/adminAuth.js";
import { getIntegrationProvider } from "../../../../src/lib/integrations.js";
import { databaseError } from "../../../../src/lib/http.js";

export async function POST() {
  const authError = await requireAdminApi();
  if (authError) return authError;
  try {
    const integration = await getIntegrationProvider("cloudinary");
    if (!integration.enabled) {
      return Response.json({ error: "Cloudinary is disabled in Admin Integrations." }, { status: 503 });
    }
    const { cloudName, apiKey, apiSecret } = integration.values;
    if (!cloudName || !apiKey || !apiSecret) {
      return Response.json({ error: "Cloudinary is not configured." }, { status: 503 });
    }
    const timestamp = Math.floor(Date.now() / 1000);
    const folder = "mitra-shop";
    cloudinary.config({
      cloud_name: cloudName,
      api_key: apiKey,
      api_secret: apiSecret,
    });
    const signature = cloudinary.utils.api_sign_request({ timestamp, folder }, apiSecret);
    return Response.json({ timestamp, folder, signature, apiKey, cloudName });
  } catch (error) {
    return databaseError(error);
  }
}
