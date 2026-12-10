import { requireAdminApi } from "../../../../src/lib/adminAuth.js";
import { connectToDatabase } from "../../../../src/lib/db.js";
import { clearIntegrationSettingsCache } from "../../../../src/lib/integrations.js";
import { revalidateStorefront } from "../../../../src/lib/revalidateStorefront.js";
import { seoSettingsSchema } from "../../../../src/lib/adminSchemas.js";
import { databaseError, readJson, validationError } from "../../../../src/lib/http.js";
import { createDefaultSeoSettings, SEO_PAGE_DEFINITIONS } from "../../../../src/lib/seoDefaults.js";
import IntegrationSettings from "../../../../src/models/IntegrationSettings.js";
import SeoSettings from "../../../../src/models/SeoSettings.js";

export async function GET() {
  const authError = await requireAdminApi();
  if (authError) return authError;
  try {
    await connectToDatabase();
    const stored = await SeoSettings.findOne({ key: "global" }).lean();
    const defaults = createDefaultSeoSettings();
    const storedPages = new Map((stored?.pages || []).map((page) => [page.path, page]));
    const settings = {
      ...defaults,
      ...(stored || {}),
      pages: SEO_PAGE_DEFINITIONS.map((definition) => ({
        ...definition,
        metaTitle: storedPages.get(definition.path)?.metaTitle || "",
        metaDescription: storedPages.get(definition.path)?.metaDescription || "",
      })),
    };
    return Response.json({ settings });
  } catch (error) {
    return databaseError(error);
  }
}

export async function PUT(request) {
  const authError = await requireAdminApi();
  if (authError) return authError;
  const { data: body, error: bodyError } = await readJson(request);
  if (bodyError) return Response.json({ error: bodyError }, { status: 400 });
  const parsed = seoSettingsSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error);

  const pageSettings = new Map(parsed.data.pages.map((page) => [page.path, page]));
  const settings = {
    ...parsed.data,
    pages: SEO_PAGE_DEFINITIONS.map((definition) => ({
      ...definition,
      metaTitle: pageSettings.get(definition.path)?.metaTitle || "",
      metaDescription: pageSettings.get(definition.path)?.metaDescription || "",
    })),
  };
  try {
    await connectToDatabase();
    const stored = await SeoSettings.findOne({ key: "global" })
      .select("googleAnalyticsId googleSearchConsoleCode")
      .lean();
    const item = await SeoSettings.findOneAndUpdate(
      { key: "global" },
      { $set: settings, $setOnInsert: { key: "global" } },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
    ).lean();
    const integrationUpdate = {};
    if (stored?.googleAnalyticsId !== settings.googleAnalyticsId) {
      integrationUpdate["providers.googleAnalytics.updatedAt"] = new Date();
    }
    if (stored?.googleSearchConsoleCode !== settings.googleSearchConsoleCode) {
      integrationUpdate["providers.searchConsole.updatedAt"] = new Date();
    }
    if (Object.keys(integrationUpdate).length) {
      await IntegrationSettings.findOneAndUpdate(
        { key: "global" },
        { $set: integrationUpdate },
        { upsert: true, new: true },
      );
    }
    clearIntegrationSettingsCache();
    revalidateStorefront();
    return Response.json({ settings: item });
  } catch (error) {
    return databaseError(error);
  }
}
