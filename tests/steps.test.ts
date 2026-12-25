import test from "node:test";
import assert from "node:assert/strict";
import { backupSchema, encodeBackup, recordSchema, type Row } from "../src/hub/backup";
import { summarizeMetric, weeklyMetrics } from "../src/insights/metrics";
import { shiftDay } from "../src/reminders/model";
import {
  mergeReading,
  parseGoal,
  readFrom,
  selectSteps,
  shortSteps,
  summarizeSteps,
} from "../src/steps/model";

const today = "2024-03-02";
const day = (key: string, steps: number, deleted = false): Row => ({
  kind: "steps.day",
  id: key,
  updated: 1,
  deleted,
  value: { day: key, steps },
});
const goal = (steps: number): Row => ({
  kind: "steps.goal",
  id: "daily",
  updated: 1,
  deleted: false,
  value: { steps },
});
const at = (key: string, hour: number) =>
  +new Date(key + "T" + String(hour).padStart(2, "0") + ":00:00");

test("hours are added up by local day, split at midnight", () => {
  const rows = mergeReading(
    [],
    [
      { start: at("2024-03-01", 0), steps: 40 },
      { start: at("2024-03-01", 23), steps: 60 },
      { start: at(today, 0), steps: 25 },
      { start: at(today, 9), steps: 0 },
    ],
  );
  assert.deepEqual(
    rows.map((r) => r.kind === "steps.day" && [r.id, r.value.day, r.value.steps]),
    [
      ["2024-03-01", "2024-03-01", 100],
      [today, today, 25],
    ],
  );
  for (const row of rows) assert.ok(recordSchema.safeParse(row).success);
});

test("a saved day only goes up, and an unchanged reading writes nothing", () => {
  const saved = [day(today, 5000)];
  const read = (steps: number) =>
    mergeReading(saved, [{ start: at(today, 8), steps }]);
  assert.deepEqual(read(300), []);
  assert.deepEqual(read(5000), []);
  assert.equal(selectSteps([...saved, ...read(5200)]).days.get(today), 5200);
  // A day restored from an older backup and then removed starts again.
  assert.equal(mergeReading([day(today, 9000, true)], [{ start: at(today, 8), steps: 10 }]).length, 1);
});

test("a reading starts at local midnight ten days back, today included", () => {
  const from = readFrom(new Date(2024, 2, 2, 15, 45));
  assert.deepEqual(
    [from.getFullYear(), from.getMonth(), from.getDate(), from.getHours(), from.getMinutes()],
    [2024, 1, 22, 0, 0],
  );
});

test("the week covers leap day, and uncounted days stay out of the average", () => {
  const data = summarizeSteps(
    [day("2024-02-24", 99), day("2024-02-29", 9000), day(today, 1000), day("2024-03-01", 7000, true)],
    today,
  );
  assert.deepEqual(
    data.week.map((d) => d.steps),
    [null, null, null, null, 9000, null, 1000],
  );
  assert.equal(data.average, 5000);
  assert.equal(data.counted, 2);
  assert.equal(data.goalDays, 1);
  assert.equal(data.goal, 8000);
});

test("a streak keeps yesterday until today ends and stops at a missed day", () => {
  const back = (n: number) => shiftDay(today, -n);
  const rows = [goal(5000), day(back(1), 5000), day(back(2), 6000), day(back(3), 4999)];
  assert.equal(summarizeSteps(rows, today).streak, 2);
  assert.equal(summarizeSteps([...rows, day(today, 200)], today).streak, 2);
  assert.equal(summarizeSteps([...rows, day(today, 5000)], today).streak, 3);
  assert.equal(summarizeSteps([], today).streak, 0);
});

test("goals accept grouped digits within range only", () => {
  assert.equal(parseGoal(" 10,000 "), 10000);
  assert.equal(parseGoal("1,00,000"), 100000);
  for (const text of ["", "99", "100001", "8000.5", "-500", "8k"])
    assert.equal(parseGoal(text), null, text);
});

test("bar labels stay short and never round up to a goal", () => {
  assert.deepEqual([0, 940, 7990, 9999, 12950].map(shortSteps), ["0", "940", "7.9k", "9.9k", "12k"]);
});

test("steps travel in version 14 backups, and older versions refuse them", () => {
  const rows = [day(today, 1234), goal(9000)];
  const backup = JSON.parse(encodeBackup(rows));
  assert.equal(backup.version, 14);
  assert.deepEqual(backupSchema.parse(backup).records, rows);
  assert.equal(backupSchema.safeParse({ ...backup, version: 13 }).success, false);
  // Hubs without steps keep writing the version older installs can read.
  assert.equal(JSON.parse(encodeBackup([])).version, 3);
  assert.equal(recordSchema.safeParse({ ...day(today, 5), id: "2024-03-01" }).success, false);
});

test("Insights averages counted days against the goal", () => {
  const input = { rows: [day(today, 9000), day("2024-03-01", 7000)], today, usage: [] };
  const s = summarizeMetric(weeklyMetrics.steps, input);
  assert.equal(s.current, 8000);
  assert.equal(s.goalDays, 1);
  assert.equal(summarizeMetric(weeklyMetrics.steps, { ...input, rows: [] }).current, null);
});
