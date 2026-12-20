import { test } from "node:test";
import assert from "node:assert/strict";
import { periodLabel, periodRange, periodSeries } from "../src/expenses/periods";

const prefs = { weekStart: 1, monthStart: 1 };

test("week honours weekStart, including on a Sunday", () => {
  // 20-Dec-2026 is a Sunday.
  assert.deepEqual(periodRange("week", "2026-12-20", prefs), { from: "2026-12-14", through: "2026-12-20" });
  assert.deepEqual(periodRange("week", "2026-12-20", { ...prefs, weekStart: 0 }), { from: "2026-12-20", through: "2026-12-26" });
  assert.deepEqual(periodRange("week", "2026-12-21", prefs), { from: "2026-12-21", through: "2026-12-27" });
});

test("financial month start 25", () => {
  const p = { ...prefs, monthStart: 25 };
  assert.deepEqual(periodRange("month", "2027-01-10", p), { from: "2026-12-25", through: "2027-01-24" });
  assert.deepEqual(periodRange("month", "2027-01-25", p), { from: "2027-01-25", through: "2027-02-24" });
  assert.deepEqual(periodRange("lastMonth", "2027-01-10", p), { from: "2026-11-25", through: "2026-12-24" });
});

test("lastMonth across a year boundary and other presets", () => {
  assert.deepEqual(periodRange("lastMonth", "2027-01-05", prefs), { from: "2026-12-01", through: "2026-12-31" });
  assert.deepEqual(periodRange("month", "2028-02-10", prefs), { from: "2028-02-01", through: "2028-02-29" });
  assert.deepEqual(periodRange("today", "2026-12-18", prefs), { from: "2026-12-18", through: "2026-12-18" });
  assert.deepEqual(periodRange("year", "2026-12-18", prefs), { from: "2026-01-01", through: "2026-12-31" });
  assert.deepEqual(
    periodRange("custom", "2026-12-18", prefs, { from: "2026-12-20", through: "2026-12-01" }),
    { from: "2026-12-01", through: "2026-12-20" },
  );
});

test("series steps back whole periods", () => {
  assert.deepEqual(periodSeries("month", "2027-01-10", { ...prefs, monthStart: 25 }, 3), [
    { from: "2026-10-25", through: "2026-11-24" },
    { from: "2026-11-25", through: "2026-12-24" },
    { from: "2026-12-25", through: "2027-01-24" },
  ]);
  assert.deepEqual(periodSeries("week", "2026-12-20", prefs, 2), [
    { from: "2026-12-07", through: "2026-12-13" },
    { from: "2026-12-14", through: "2026-12-20" },
  ]);
  assert.deepEqual(
    periodSeries("custom", "2026-12-18", prefs, 2, { from: "2026-12-11", through: "2026-12-20" }),
    [
      { from: "2026-12-01", through: "2026-12-10" },
      { from: "2026-12-11", through: "2026-12-20" },
    ],
  );
  assert.equal(periodLabel({ from: "2026-12-01", through: "2026-12-31" }), "Dec 2026");
  assert.equal(periodLabel({ from: "2026-12-25", through: "2027-01-24" }), "25-Dec – 24-Jan");
  assert.equal(periodLabel({ from: "2026-12-18", through: "2026-12-18" }), "18-Dec-2026");
});
