import test from "node:test";
import assert from "node:assert/strict";
import { createProductViewIdentity, isLikelyBot } from "../src/lib/productViews.js";

test("view identity is hashed and deduplication is scoped to the UTC day", () => {
  const now = new Date("2026-12-09T12:00:00.000Z");
  const first = createProductViewIdentity("visitor-identifier-with-adequate-randomness", now);
  const repeated = createProductViewIdentity("visitor-identifier-with-adequate-randomness", now);
  const differentVisitor = createProductViewIdentity("a-different-visitor-identifier-with-adequate-randomness", now);
  const nextDay = createProductViewIdentity(
    "visitor-identifier-with-adequate-randomness",
    new Date("2026-12-10T00:01:00.000Z"),
  );
  assert.equal(first.visitorHash, repeated.visitorHash);
  assert.notEqual(first.visitorHash, differentVisitor.visitorHash);
  assert.notEqual(first.visitorHash, "visitor-identifier-with-adequate-randomness");
  assert.equal(first.day, "2026-12-09");
  assert.equal(nextDay.day, "2026-12-10");
});

test("known bot user agents are excluded while regular browsers can count", () => {
  assert.equal(isLikelyBot("Googlebot/2.1"), true);
  assert.equal(isLikelyBot("curl/8.4.0"), true);
  assert.equal(isLikelyBot("Mozilla/5.0 (Windows NT 10.0; Win64; x64)"), false);
  assert.equal(isLikelyBot(""), true);
});
