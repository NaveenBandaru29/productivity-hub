import assert from "node:assert/strict";
import test from "node:test";
import { editorViewport, fieldScrollDelta, keyboardInWindow } from "../src/hub/keyboard-geometry";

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

test("note toolbar avoids an overlay keyboard without duplicating native resize or iOS avoidance", () => {
  const area = { top: 0, bottom: 458 };
  assert.deepEqual(editorViewport(40, 772, area, false), { bottom: 354, compact: true, short: false });
  assert.equal(editorViewport(40, 418, area, false).bottom, 0);
  assert.equal(editorViewport(40, 772, area, true).bottom, 0);
});

test("note toolbar adapts to landscape, short keyboard space and dismissal", () => {
  assert.equal(editorViewport(0, 320, null, false).short, true);
  assert.equal(editorViewport(0, 812, { top: 0, bottom: 260 }, false).short, true);
  assert.deepEqual(editorViewport(0, 812, null, false), { bottom: 0, compact: false, short: false });
});

test("the POCO editor accounts for the status bar exactly once in either Android coordinate system", () => {
  const area = { top: 0, bottom: 534 };
  assert.equal(editorViewport(0, 864, area, false, 40).bottom, 370);
  assert.equal(editorViewport(40, 864, area, false, 40).bottom, 370);
  assert.equal(editorViewport(0, 494, area, false, 40).bottom, 0);
});

test("a Save bar clears the POCO keyboard in Expo Go and in an edge-to-edge build", () => {
  // Measured on the phone: a 904 dp screen, 40 dp status bar, keyboard top at 534 dp.
  const keyboard = { top: 0, bottom: 534 };
  const lift = (y: number, height: number, bottom: number) => Math.max(0, y + height - bottom);
  assert.equal(lift(56, 808, keyboardInWindow(keyboard, 40, false).bottom), 370);
  assert.equal(lift(96, 808, keyboardInWindow(keyboard, 40, true).bottom), 370);
});
