import assert from "node:assert/strict";
import test from "node:test";
import { fieldScrollDelta } from "../src/hub/keyboard-geometry";

test("keyboard scrolling moves only enough to reveal a label, field and nearby submit", () => {
  const area = { top: 80, bottom: 400 };
  assert.equal(fieldScrollDelta(area, 160, 72, 56), 0);
  assert.equal(fieldScrollDelta(area, 340, 72, 56), 80);
  assert.equal(fieldScrollDelta(area, 22, 72, 0), -70);
  assert.equal(fieldScrollDelta(area, 260, 72, 56), 0);
});

test("short keyboard viewports prioritize the field and its label", () => {
  const area = { top: 100, bottom: 200 };
  assert.equal(fieldScrollDelta(area, 150, 70, 56), 38);
  assert.equal(fieldScrollDelta(area, 90, 140, 56), -22);
});
