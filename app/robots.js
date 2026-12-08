import { getSiteOrigin } from "../src/lib/seo.js";

export default function robots() {
  const origin = getSiteOrigin();
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/api"],
    },
    sitemap: `${origin}/sitemap.xml`,
    host: origin,
  };
}
