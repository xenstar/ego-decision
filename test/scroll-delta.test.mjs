import test from "node:test";
import assert from "node:assert/strict";
import { chooseRevealDirection, scrollDeltaForViewport } from "../decider-loop.mjs";

test("scroll step stays inside a short viewport instead of overshooting it", () => {
  const delta = scrollDeltaForViewport(428, "down");
  assert.equal(delta, 342);
  assert.equal(scrollDeltaForViewport(428, "up"), -342);
  assert.ok(Math.abs(delta) < 428);
});

test("scroll step is capped at 600px for tall viewports", () => {
  assert.equal(scrollDeltaForViewport(900, "down"), 600);
  assert.equal(scrollDeltaForViewport(1200, "up"), -600);
});

test("scroll step falls back to 600px when the viewport height is unknown", () => {
  assert.equal(scrollDeltaForViewport(undefined, "down"), 600);
  assert.equal(scrollDeltaForViewport(0, "up"), -600);
  assert.equal(scrollDeltaForViewport(Number.NaN, "down"), 600);
});

test("scroll step has a small floor and never exceeds the viewport height", () => {
  assert.equal(scrollDeltaForViewport(50, "down"), 64);
  for (const height of [120, 200, 320, 428, 640, 768, 900, 1080]) {
    const delta = Math.abs(scrollDeltaForViewport(height, "down"));
    assert.ok(delta > 0);
    assert.ok(delta <= Math.max(64, height), "delta " + delta + " should fit viewport " + height);
  }
});

test("auto reveal keeps scrolling in the same direction across empty viewports", () => {
  assert.equal(chooseRevealDirection(null, { canScrollDown: true, canScrollUp: false }), "down");
  assert.equal(chooseRevealDirection("down", { canScrollDown: true, canScrollUp: true }), "down");
  assert.equal(chooseRevealDirection("up", { canScrollDown: true, canScrollUp: true }), "up");
});

test("auto reveal stops at the page edge instead of reversing", () => {
  assert.equal(chooseRevealDirection("down", { canScrollDown: false, canScrollUp: true }), null);
  assert.equal(chooseRevealDirection("up", { canScrollDown: true, canScrollUp: false }), null);
  assert.equal(chooseRevealDirection(null, { canScrollDown: false, canScrollUp: false }), null);
});

