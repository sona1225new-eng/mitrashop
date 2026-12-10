import { z } from "zod";
import { requireAdminApi } from "../../../../../src/lib/adminAuth.js";
import { connectToDatabase } from "../../../../../src/lib/db.js";
import { databaseError, readJson, validationError } from "../../../../../src/lib/http.js";
import StoreProfile from "../../../../../src/models/StoreProfile.js";

const storeProfileSchema = z.object({
  storeName: z.string().trim().min(2).max(120),
  contactEmail: z.union([z.string().trim().email().max(254), z.literal("")]).default(""),
  phone: z.string().trim().max(40).default(""),
  address: z.string().trim().max(1000).default(""),
  logo: z.string().trim().max(2048).refine(
    (value) => !value || /^(https?:\/\/|\/(?!\/))/i.test(value),
    "Use an absolute image URL or a site-relative path.",
  ).default(""),
});

export async function GET() {
  const authError = await requireAdminApi();
  if (authError) return authError;
  try {
    await connectToDatabase();
    const stored = await StoreProfile.findOne({ key: "global" }).lean();
    return Response.json({
      settings: {
        storeName: stored?.storeName || "Mitra Shop",
        contactEmail: stored?.contactEmail || "",
        phone: stored?.phone || "",
        address: stored?.address || "",
        logo: stored?.logo || "",
      },
    });
  } catch (error) {
    return databaseError(error);
  }
}

export async function PUT(request) {
  const authError = await requireAdminApi();
  if (authError) return authError;
  const { data: body, error: bodyError } = await readJson(request);
  if (bodyError) return Response.json({ error: bodyError }, { status: 400 });
  const parsed = storeProfileSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);

  try {
    await connectToDatabase();
    const settings = await StoreProfile.findOneAndUpdate(
      { key: "global" },
      { $set: parsed.data, $setOnInsert: { key: "global" } },
      { upsert: true, new: true, runValidators: true },
    ).lean();
    return Response.json({ settings });
  } catch (error) {
    return databaseError(error);
  }
}
