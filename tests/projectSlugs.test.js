import assert from "node:assert/strict";
import test from "node:test";
import { chooseUniqueProjectSlug, slugifyProjectTitle } from "../src/lib/projectSlugs.js";

test("project titles become normalized lowercase slugs", () => {
  assert.equal(slugifyProjectTitle("  Café Sensor Kit!  "), "cafe-sensor-kit");
  assert.equal(slugifyProjectTitle("Smart  Home / IoT"), "smart-home-iot");
  assert.equal(slugifyProjectTitle("!!"), "ready-made-project");
  assert.equal(slugifyProjectTitle("A!"), "a-project");
});

test("duplicate project slugs receive the next available numeric suffix", () => {
  assert.equal(chooseUniqueProjectSlug("robot-kit", new Set()), "robot-kit");
  assert.equal(chooseUniqueProjectSlug("robot-kit", new Set(["robot-kit"])), "robot-kit-2");
  assert.equal(
    chooseUniqueProjectSlug("robot-kit", new Set(["robot-kit", "robot-kit-2", "robot-kit-3"])),
    "robot-kit-4",
  );
});
