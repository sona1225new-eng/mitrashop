import { cache } from "react";
import { connectToDatabase } from "./db.js";
import { createDefaultSeoSettings, SEO_PAGE_DEFINITIONS } from "./seoDefaults.js";
import { getIntegrationToggles } from "./integrations.js";
import SeoSettings from "../models/SeoSettings.js";
import Article from "../models/Article.js";

export function getSiteOrigin() {
  const configuredOrigin = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configuredOrigin) {
    try {
      return new URL(configuredOrigin).origin;
    } catch (error) {
      console.error("Invalid NEXT_PUBLIC_SITE_URL; using the Mitra Shop production origin.", error);
    }
  }
  return "https://mitrashop-sigma.vercel.app";
}

export function absoluteUrl(value = "/") {
  try {
    return new URL(value, `${getSiteOrigin()}/`).toString();
  } catch (error) {
    console.error("Could not build SEO URL; using the site root.", error);
    return `${getSiteOrigin()}/`;
  }
}

export const getSeoSettings = cache(async () => {
  const defaults = createDefaultSeoSettings();
  try {
    await connectToDatabase();
    const stored = await SeoSettings.findOne({ key: "global" }).lean();
    const toggles = await getIntegrationToggles();
    if (!stored) {
      return {
        ...defaults,
        googleAnalyticsId: toggles.googleAnalyticsId,
        googleSearchConsoleCode: toggles.googleSearchConsoleCode,
        googleAnalyticsEnabled: toggles.googleAnalytics,
        googleSearchConsoleEnabled: toggles.searchConsole,
      };
    }
    const storedPages = new Map((stored.pages || []).map((page) => [page.path, page]));
    return {
      ...defaults,
      ...stored,
      googleAnalyticsId: stored.googleAnalyticsId || toggles.googleAnalyticsId,
      googleSearchConsoleCode: stored.googleSearchConsoleCode || toggles.googleSearchConsoleCode,
      googleAnalyticsEnabled: toggles.googleAnalytics,
      googleSearchConsoleEnabled: toggles.searchConsole,
      pages: SEO_PAGE_DEFINITIONS.map((definition) => ({
        ...definition,
        metaTitle: storedPages.get(definition.path)?.metaTitle || "",
        metaDescription: storedPages.get(definition.path)?.metaDescription || "",
      })),
    };
  } catch (error) {
    console.error("SEO settings unavailable; using built-in defaults:", error.message);
    return defaults;
  }
});

export function getPageSeo(settings, path) {
  return settings.pages?.find((page) => page.path === path) || {};
}

export function buildMetadata({ settings, path = "/", title, titleIsExact = false, description, image, type = "website" }) {
  const pageSettings = getPageSeo(settings, path);
  const siteTitle = settings?.siteTitle || "Mitra Shop — Ideas into reality";
  const baseTitle = title || siteTitle;
  const resolvedTitle = pageSettings.metaTitle || (
    titleIsExact || baseTitle === siteTitle ? baseTitle : `${baseTitle} | ${siteTitle}`
  );
  const resolvedDescription = pageSettings.metaDescription || description || settings?.defaultDescription || "";
  const shareImage = image || settings?.defaultShareImage;
  const imageUrl = shareImage ? absoluteUrl(shareImage) : undefined;
  const verificationCode = settings?.googleSearchConsoleEnabled !== false
    ? settings?.googleSearchConsoleCode?.trim()
    : "";
  return {
    metadataBase: new URL(`${getSiteOrigin()}/`),
    title: resolvedTitle,
    description: resolvedDescription,
    alternates: { canonical: absoluteUrl(path) },
    ...(verificationCode ? { verification: { google: verificationCode } } : {}),
    openGraph: {
      type,
      siteName: siteTitle,
      title: resolvedTitle,
      description: resolvedDescription,
      url: absoluteUrl(path),
      ...(imageUrl ? { images: [{ url: imageUrl }] } : {}),
    },
    twitter: {
      card: imageUrl ? "summary_large_image" : "summary",
      title: resolvedTitle,
      description: resolvedDescription,
      ...(imageUrl ? { images: [imageUrl] } : {}),
    },
  };
}

export function serializeJsonLd(value) {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

export const getPublishedArticle = cache(async (slug) => {
  try {
    await connectToDatabase();
    return await Article.findOne({ slug, status: "published" }).lean();
  } catch (error) {
    console.error("Could not load article SEO data:", error.message);
    return null;
  }
});
