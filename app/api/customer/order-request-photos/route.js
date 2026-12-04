import { Buffer } from "node:buffer";
import mongoose from "mongoose";
import { v2 as cloudinary } from "cloudinary";
import { getCustomerSession } from "../../../../src/lib/adminAuth.js";
import { connectToDatabase } from "../../../../src/lib/db.js";
import Order from "../../../../src/models/Order.js";

const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const ALLOWED_PHOTO_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function POST(request) {
  const customerSession = await getCustomerSession();
  if (!customerSession) return Response.json({ error: "Customer login required." }, { status: 401 });

  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > MAX_PHOTO_BYTES + 65536) {
    return Response.json({ error: "Choose an image up to 5 MB." }, { status: 413 });
  }

  const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = process.env;
  if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
    return Response.json({ error: "Photo uploads are not configured." }, { status: 503 });
  }

  try {
    const formData = await request.formData();
    const photo = formData.get("photo");
    if (!photo || typeof photo.arrayBuffer !== "function") {
      return Response.json({ error: "Choose an image to upload." }, { status: 400 });
    }
    if (!ALLOWED_PHOTO_TYPES.has(photo.type) || photo.size > MAX_PHOTO_BYTES) {
      return Response.json({ error: "Choose a JPG, PNG, or WebP image up to 5 MB." }, { status: 400 });
    }
    const orderId = formData.get("orderId");
    if (typeof orderId !== "string" || !mongoose.isValidObjectId(orderId)) {
      return Response.json({ error: "A valid delivered order is required for photo uploads." }, { status: 400 });
    }
    await connectToDatabase();
    const order = await Order.findOne({ _id: orderId, user: customerSession.sub }).lean();
    if (!order) return Response.json({ error: "Order not found." }, { status: 404 });
    const deliveredEvent = [...(order.statusHistory || [])].reverse().find((event) => event.status === "Delivered");
    const deliveredAt = new Date(deliveredEvent?.at || order.updatedAt || order.createdAt).getTime();
    if (order.status !== "Delivered" || !Number.isFinite(deliveredAt) || Date.now() < deliveredAt
      || Date.now() - deliveredAt > 7 * 24 * 60 * 60 * 1000) {
      return Response.json({ error: "Photos can be uploaded only within the 7-day return window." }, { status: 409 });
    }

    cloudinary.config({
      cloud_name: CLOUDINARY_CLOUD_NAME,
      api_key: CLOUDINARY_API_KEY,
      api_secret: CLOUDINARY_API_SECRET,
    });
    const bytes = Buffer.from(await photo.arrayBuffer());
    const result = await new Promise((resolve, reject) => {
      cloudinary.uploader.upload_stream(
        { folder: "mitra-shop/order-requests", resource_type: "image" },
        (error, uploaded) => error ? reject(error) : resolve(uploaded),
      ).end(bytes);
    });
    if (!result?.secure_url) throw new Error("Image upload did not return a secure URL.");
    return Response.json({ photo: result.secure_url }, { status: 201 });
  } catch (error) {
    console.error("Customer order request photo upload failed:", error);
    return Response.json({ error: error.message || "Photo upload failed." }, { status: 503 });
  }
}
