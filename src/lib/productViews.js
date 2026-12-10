import { createHash } from "node:crypto";

export function isLikelyBot(userAgent) {
  return !userAgent || /(bot|crawler|spider|slurp|headless|lighthouse|prerender|preview|facebookexternalhit|monitoring|curl|wget|python|scrapy|httpclient|node-fetch|axios|phantomjs|selenium)/i.test(userAgent);
}

export function createProductViewIdentity(visitorId, now = new Date()) {
  return {
    visitorHash: createHash("sha256").update(visitorId).digest("hex"),
    day: now.toISOString().slice(0, 10),
    expiresAt: new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000),
  };
}
