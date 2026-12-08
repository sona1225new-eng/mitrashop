import assert from "node:assert/strict";
import test from "node:test";
import { articleSchema, seoSettingsSchema } from "../src/lib/adminSchemas.js";
import { buildMetadata, serializeJsonLd } from "../src/lib/seo.js";
import { createDefaultSeoSettings, SEO_PAGE_DEFINITIONS } from "../src/lib/seoDefaults.js";

test("SEO metadata uses page overrides and builds canonical social URLs", (context) => {
  const previousOrigin = process.env.NEXT_PUBLIC_SITE_URL;
  process.env.NEXT_PUBLIC_SITE_URL = "https://shop.example/base";
  context.after(() => {
    if (previousOrigin === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
    else process.env.NEXT_PUBLIC_SITE_URL = previousOrigin;
  });

  const settings = createDefaultSeoSettings();
  settings.pages[2].metaTitle = "Mitra Maker Journal";
  settings.pages[2].metaDescription = "Guides for makers.";
  const metadata = buildMetadata({ settings, path: "/blog", title: "Fallback", image: "/share.jpg" });

  assert.equal(metadata.title, "Mitra Maker Journal");
  assert.equal(metadata.description, "Guides for makers.");
  assert.equal(metadata.alternates.canonical, "https://shop.example/blog");
  assert.equal(metadata.openGraph.url, "https://shop.example/blog");
  assert.equal(metadata.openGraph.images[0].url, "https://shop.example/share.jpg");
  assert.equal(metadata.twitter.card, "summary_large_image");

  const defaultMetadata = buildMetadata({ settings, path: "/cart", title: "Your Cart" });
  assert.equal(defaultMetadata.title, `Your Cart | ${settings.siteTitle}`);
});

test("SEO settings reject duplicate paths, unsafe share URLs, and malformed GA IDs", () => {
  const settings = createDefaultSeoSettings();
  assert.equal(seoSettingsSchema.safeParse(settings).success, true);
  assert.equal(seoSettingsSchema.safeParse({
    ...settings,
    pages: [...settings.pages, settings.pages[0]],
  }).success, false);
  assert.equal(seoSettingsSchema.safeParse({ ...settings, defaultShareImage: "//untrusted.example/image.jpg" }).success, false);
  assert.equal(seoSettingsSchema.safeParse({ ...settings, googleAnalyticsId: "G-NOT VALID" }).success, false);
  assert.equal(SEO_PAGE_DEFINITIONS.length, settings.pages.length);
});

test("article SEO fields enforce search-result character limits and safe share image paths", () => {
  const article = {
    title: "A useful guide",
    slug: "a-useful-guide",
    type: "blog",
    content: "<p>Article body</p>",
    status: "draft",
    metaTitle: "x".repeat(61),
  };
  assert.equal(articleSchema.safeParse(article).success, false);
  assert.equal(articleSchema.safeParse({ ...article, metaTitle: "", shareImage: "javascript:alert(1)" }).success, false);
  assert.equal(articleSchema.safeParse({ ...article, metaTitle: "", shareImage: "/images/share.jpg" }).success, true);
});

test("JSON-LD serialization escapes markup delimiters", () => {
  const serialized = serializeJsonLd({ headline: "</script><script>alert(1)</script>" });
  assert.equal(serialized.includes("</script>"), false);
  assert.equal(serialized.includes("\\u003c/script\\u003e"), true);
});
