import test from "node:test";
import assert from "node:assert/strict";
import { backupSchema, encodeBackup, type Row } from "../src/hub/backup";
import { parseMl, summarizeWater } from "../src/water/model";

import {
  hydrationHistory,
  nextWaterReminder,
  readVolume,
  reportDays,
  volume,
} from "../src/water/hydration";

function drink(
  day: string,
  loggedAt: number,
  ml: number,
): Extract<Row, { kind: "water.drink" }> {
  return {
    kind: "water.drink",
    id: String(loggedAt),
    updated: 1,
    deleted: false,
    value: { day, time: "12:30", loggedAt, ml },
  };
}

test("water history uses seven local dates across leap day, excluding removed and older entries", () => {
  const rows = [
    drink("2024-02-24", 1, 100),
    drink("2024-02-25", 2, 150),
    drink("2024-02-29", 3, 250),
    drink("2024-03-02", 4, 300),
    drink("2024-03-02", 5, 150),
    { ...drink("2024-03-02", 6, 500), deleted: true },
  ];
  const data = summarizeWater(rows, "2024-03-02");
  assert.deepEqual(
    data.week.map((day) => day.ml),
    [150, 0, 0, 0, 250, 0, 450],
  );
  assert.deepEqual(
    data.drinks.map((row) => row.id),
    ["5", "4"],
  );
  assert.equal(data.todayMl, 450);
  assert.equal(summarizeWater(rows, "2024-03-03").todayMl, 0);
});

test("water entries require positive whole millilitres and a valid local date", () => {
  for (const invalid of ["", "0", "-3", "3.5", "1e3", "100000", "abc"])
    assert.equal(parseMl(invalid), null);
  assert.equal(parseMl(" 250 "), 250);
  const backup = JSON.parse(encodeBackup([drink("2026-02-30", 1, 100)]));
  assert.equal(backupSchema.safeParse(backup).success, false);
  const valid = JSON.parse(encodeBackup([drink("2026-02-28", 1, 100)]));
  assert.equal(valid.version, 4);
  assert.equal(backupSchema.safeParse(valid).success, true);
  assert.equal(backupSchema.safeParse({ ...valid, version: 3 }).success, false);
});

test("weekly report starts today, includes empty days, and rolls across leap day and New Year", () => {
  const rows = [
    drink("2024-02-29", 1, 350),
    drink("2024-03-02", 2, 150),
    drink("2024-03-03", 3, 250),
  ];
  const history = hydrationHistory(rows, "2024-03-02");
  assert.deepEqual(
    reportDays("2024-03-02", history.days).map((d) => [d.day, d.ml]),
    [
      ["2024-03-02", 150],
      ["2024-03-01", 0],
      ["2024-02-29", 350],
      ["2024-02-28", 0],
      ["2024-02-27", 0],
      ["2024-02-26", 0],
      ["2024-02-25", 0],
    ],
  );
  assert.deepEqual(reportDays("2026-01-01", new Map()).at(-1), {
    day: "2025-12-26",
    ml: 0,
  });
  assert.equal(history.streak, 1);
  assert.deepEqual(history.dates, ["2024-03-02", "2024-02-29"]);
});

test("preferences back up without changing historical millilitres and reminders cross midnight", () => {
  const prefs = { unit: "L", alerts: true, times: ["09:30", "21:00"] } as const;
  const row: Row = {
    kind: "water.preferences",
    id: "settings",
    updated: 10,
    deleted: false,
    value: { ...prefs, times: [...prefs.times] },
  };
  const backup = JSON.parse(encodeBackup([row]));
  assert.equal(backup.version, 5);
  assert.deepEqual(backupSchema.parse(backup).records, [row]);
  assert.equal(
    backupSchema.safeParse({ ...backup, version: 4 }).success,
    false,
  );
  assert.equal(readVolume(volume(350, "L"), "L"), 350);
  assert.equal(readVolume("0.0001", "L"), null);
  const next = nextWaterReminder(row.value, new Date(2026, 11, 31, 21, 0));
  assert.equal(next?.day, "2027-01-01");
  assert.equal(next?.at.getHours(), 9);
  assert.equal(
    nextWaterReminder({ ...row.value, alerts: false }, new Date()),
    null,
  );
});
