import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { getAdminSession } from "../../../../../src/lib/adminAuth.js";
import { connectToDatabase } from "../../../../../src/lib/db.js";
import { databaseError } from "../../../../../src/lib/http.js";
import { createProductViewIdentity, isLikelyBot } from "../../../../../src/lib/productViews.js";
import Product from "../../../../../src/models/Product.js";
import ProductView from "../../../../../src/models/ProductView.js";

const VIEWER_COOKIE = "mitra_product_viewer";
const VIEWER_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

function response(payload, { status = 200, visitorId = "" } = {}) {
  const headers = new Headers({ "Cache-Control": "no-store, max-age=0" });
  if (visitorId) {
    const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
    headers.append(
      "Set-Cookie",
      `${VIEWER_COOKIE}=${visitorId}; Path=/; Max-Age=${VIEWER_COOKIE_MAX_AGE}; HttpOnly; SameSite=Lax${secure}`,
    );
  }
  return Response.json(payload, { status, headers });
}

export async function POST(request, context) {
  const { slug } = await context.params;
  if (typeof slug !== "string" || slug.length > 180 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    return response({ error: "Invalid product slug." }, { status: 400 });
  }

  try {
    await connectToDatabase();
    const product = await Product.findOne({ slug, type: "product", status: "published" })
      .select("_id views")
      .lean();
    if (!product) return response({ error: "Product not found." }, { status: 404 });

    const adminSession = await getAdminSession();
    const userAgent = request.headers.get("user-agent") || "";
    if (adminSession || isLikelyBot(userAgent)) {
      return response({ views: product.views || 0, counted: false });
    }

    const cookieStore = await cookies();
    let visitorId = cookieStore.get(VIEWER_COOKIE)?.value || "";
    if (!/^[A-Za-z0-9_-]{32,64}$/.test(visitorId)) {
      visitorId = randomBytes(32).toString("base64url");
    }
    const identity = createProductViewIdentity(visitorId);
    const dedupeKey = { productId: product._id, visitorHash: identity.visitorHash, day: identity.day };

    try {
      await ProductView.create({ ...dedupeKey, expiresAt: identity.expiresAt });
    } catch (error) {
      if (error?.code !== 11000) throw error;
      const current = await Product.findById(product._id).select("views").lean();
      if (!current) return response({ error: "Product not found." }, { status: 404, visitorId });
      return response({ views: current.views || 0, counted: false }, { visitorId });
    }

    let updated;
    try {
      updated = await Product.findOneAndUpdate(
        { _id: product._id, type: "product", status: "published" },
        { $inc: { views: 1 } },
        { new: true },
      ).select("views").lean();
    } catch (error) {
      await ProductView.deleteOne(dedupeKey);
      throw error;
    }
    if (!updated) {
      await ProductView.deleteOne(dedupeKey);
      return response({ error: "Product not found." }, { status: 404, visitorId });
    }
    return response({ views: updated.views || 0, counted: true }, { visitorId });
  } catch (error) {
    return databaseError(error);
  }
}
