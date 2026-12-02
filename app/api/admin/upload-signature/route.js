import { v2 as cloudinary } from "cloudinary";
import { requireAdminApi } from "../../../../src/lib/adminAuth.js";

export async function POST() {
  const authError = await requireAdminApi();
  if (authError) return authError;
  const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = process.env;
  if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
    return Response.json({ error: "Cloudinary is not configured. Set its credentials in .env.local." }, { status: 503 });
  }
  const timestamp = Math.floor(Date.now() / 1000);
  const folder = "mitra-shop";
  cloudinary.config({
    cloud_name: CLOUDINARY_CLOUD_NAME,
    api_key: CLOUDINARY_API_KEY,
    api_secret: CLOUDINARY_API_SECRET,
  });
  const signature = cloudinary.utils.api_sign_request({ timestamp, folder }, CLOUDINARY_API_SECRET);
  return Response.json({ timestamp, folder, signature, apiKey: CLOUDINARY_API_KEY, cloudName: CLOUDINARY_CLOUD_NAME });
}
