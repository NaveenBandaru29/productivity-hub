import { dayPhase, scenePaint, skyPosition } from "../src/hub/scene-paint";
import test from "node:test";
import assert from "node:assert/strict";
import { accentColors, contrast, hueOf, mixColor } from "../src/hub/accent";
import { defaultAccent, hues, palette } from "../src/hub/design";

test("accent fills keep the exact choice, with readable labels and surface text in both themes", () => {
  for (const dark of [false, true]) {
    for (const hex of [
      "#456554",
      "#4A321C",
      "#AA3436",
      "#205593",
      "#2B313A",
      "#316C56",
      "#5856D6",
      "#F6C744",
      "#000000",
      "#FFFFFF",
      "#777777",
    ]) {
      const colors = accentColors(hex, dark);
      assert.equal(colors.accentFill, hex);
      assert.ok(contrast(colors.onAccent, hex) >= 4.5);
      for (const bg of [colors.bg, colors.surface, colors.wash]) {
        assert.ok(contrast(colors.accent, bg) >= 4.5, hex + " on " + bg);
      }
    }
    assert.notEqual(
      accentColors("#5856D6", dark).wash,
      accentColors("#316C56", dark).wash,
    );
  }
});

test("changing the accent repaints the dark navigation and card surfaces", () => {
  const forest = accentColors("#316C56", true);
  const indigo = accentColors("#5856D6", true);
  const neutral = accentColors("#888888", true);
  for (const key of ["bg", "surface", "border", "wash"] as const) {
    assert.notEqual(indigo[key], forest[key]);
    assert.notEqual(indigo[key], neutral[key]);
  }
  assert.ok(contrast(indigo.fg, indigo.surface) >= 4.5);
  assert.ok(contrast(indigo.muted, indigo.surface) >= 4.5);
});

const presets = {
  Sage: "#2C6B47",
  Earth: "#7A4B1E",
  Crimson: "#B3261E",
  Forest: "#316C56",
  Indigo: "#5856D6",
  Plum: "#85496A",
  Terracotta: "#B75234",
  Gold: "#E9B942",
};
const neutrals = ["bg", "surface", "elevated", "track", "border", "outline", "muted", "fg"] as const;

test("every neutral takes the chosen colour's hue instead of staying blue", () => {
  for (const [name, hex] of Object.entries(presets)) {
    for (const dark of [false, true]) {
      const colors = accentColors(hex, dark);
      for (const key of neutrals) {
        const hue = hueOf(colors[key]);
        // White paper has no hue to compare.
        if (hue === null) continue;
        const gap = Math.abs(((hue - hueOf(hex)! + 540) % 360) - 180);
        // Near-black and near-white round to whole channels, so allow some drift.
        assert.ok(gap <= 25, `${name} ${dark ? "dark" : "light"} ${key} ${colors[key]} is ${gap}° off`);
      }
    }
  }
});

test("ink on the accent carries no leftover blue in dark themes", () => {
  for (const [name, hex] of Object.entries(presets)) {
    const { accent, onPrimary } = accentColors(hex, true);
    const gap = Math.abs(((hueOf(onPrimary)! - hueOf(accent)! + 540) % 360) - 180);
    assert.ok(gap <= 25, name + " " + onPrimary);
    assert.ok(contrast(onPrimary, accent) >= 3, name + " " + onPrimary);
  }
});

test("a grey accent gives grey surfaces", () => {
  for (const hex of ["#777777", "#000000", "#FFFFFF"])
    for (const dark of [false, true]) {
      const colors = accentColors(hex, dark);
      for (const key of neutrals) assert.equal(hueOf(colors[key]), null, hex + " " + key);
    }
});

test("text and control edges stay readable on every surface of every theme", () => {
  for (const hex of [...Object.values(presets), defaultAccent, "#205593", "#2B313A", "#6E6E73", "#FFFF00", "#00FF00", "#FF00FF"])
    for (const dark of [false, true]) {
      const c = accentColors(hex, dark);
      for (const ground of [c.bg, c.surface, c.elevated, c.wash]) {
        assert.ok(contrast(c.fg, ground) >= 7, hex + " fg on " + ground);
        assert.ok(contrast(c.muted, ground) >= 4.5, hex + " muted on " + ground);
      }
      for (const ground of [c.bg, c.surface])
        assert.ok(contrast(c.outline, ground) >= 3, hex + " outline on " + ground);
    }
});

test("text on every landscape stays readable, whatever the accent, theme or hour", () => {
  for (const hex of [defaultAccent, "#1D4E89", "#5856D6", "#B75234", "#E9B942", "#FFFFFF", "#000000", "#FFFF00"])
    for (const dark of [false, true])
      for (const hour of [6, 12, 18, 23]) {
        const paint = scenePaint(hex, dark, hour);
        const where = [hex, dark ? "dark" : "light", hour].join(" ");
        for (const ground of [paint.sky, paint.horizon, paint.far]) {
          assert.ok(contrast(paint.ink, ground) >= 4.5, where + " title on " + ground);
          assert.ok(contrast(paint.soft, ground) >= 3, where + " detail on " + ground);
        }
        assert.ok(contrast(paint.soft, paint.sky) >= 4.5, where + " detail on the sky");
        assert.notEqual(paint.near, paint.mid);
      }
});

test("the sun crosses the sky by day and the moon by night", () => {
  assert.deepEqual([5, 8, 17, 20, 2].map(dayPhase), ["dawn", "day", "dusk", "night", "night"]);
  assert.ok(skyPosition(6).x < skyPosition(12).x && skyPosition(12).x < skyPosition(19).x);
  assert.ok(skyPosition(12).rise > skyPosition(6).rise);
  for (let hour = 0; hour < 24; hour++) {
    const { x, rise } = skyPosition(hour);
    assert.ok(x >= 0 && x <= 1 && rise >= 0 && rise <= 1, String(hour));
  }
});

test("every tool hue reads on its own tile and on a card", () => {
  for (const [name, tones] of Object.entries(hues)) {
    for (const dark of [false, true]) {
      const color = tones[dark ? 1 : 0];
      const { surface } = accentColors(defaultAccent, dark);
      const tile = mixColor(surface, color, dark ? 0.18 : 0.12);
      assert.ok(contrast(color, surface) >= 4.5, name + " on a card");
      assert.ok(contrast(color, tile) >= 3, name + " on its tile");
    }
  }
});

test("control edges stay visible against the page and cards", () => {
  for (const { outline, surface, bg } of [palette.light, palette.dark]) {
    assert.ok(contrast(outline, surface) >= 3);
    assert.ok(contrast(outline, bg) >= 3);
  }
});
