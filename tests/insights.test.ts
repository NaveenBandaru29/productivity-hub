import test from "node:test";
import assert from "node:assert/strict";
import type { Row } from "../src/hub/backup";
import { blankTask } from "../src/todo/model";
import type { UsageDay } from "../src/wellbeing/usage";
import { measureTarget, placeInLayer, sameRect } from "../src/insights/measure";
import {
  biggestShift,
  busiestDay,
  dayFullness,
  minutesLabel,
  summarizeMetric,
  weeklyMetrics,
  windowDates,
  type WeeklyInput,
  withNoun,
} from "../src/insights/metrics";

const today = "2024-03-06";
const at = (date: string, time = "10:00") => new Date(date + "T" + time).getTime();
const input = (rows: Row[], usage: UsageDay[] = []): WeeklyInput => ({ rows, today, usage });

const task = (id: string, completed: string | null): Row => ({
  kind: "todo.task",
  id,
  updated: 1,
  deleted: false,
  value: { ...blankTask(1), title: "Task " + id, completed: completed ? at(completed) : null },
});
const focus = (id: string, date: string, minutes: number): Row => ({
  kind: "pomodoro.session",
  id,
  updated: 1,
  deleted: false,
  value: { startAt: at(date) - minutes * 60_000, endAt: at(date), minutes, task: null, taskTitle: null },
});
const drink = (id: string, day: string, ml: number, deleted = false): Row => ({
  kind: "water.drink",
  id,
  updated: 1,
  deleted,
  value: { day, time: "10:00", loggedAt: at(day), ml },
});
const goal = (ml: number): Row => ({ kind: "water.goal", id: "daily", updated: 1, deleted: false, value: { ml } });
const usageDay = (date: string, minutes: number, coverage: UsageDay["coverage"] = "complete"): UsageDay => ({
  date,
  totalMs: minutes * 60_000,
  unlocks: 0,
  coverage,
  coverageEnd: null,
  matchedTotalMs: null,
  apps: [],
});

test("the window holds the week before and this week, ending today", () => {
  const dates = windowDates(today);
  assert.equal(dates.length, 14);
  assert.equal(dates[0], "2024-02-22");
  assert.equal(dates[13], today);
});

test("task completions total this week and compare with the week before", () => {
  const s = summarizeMetric(
    weeklyMetrics.todo,
    input([
      task("a", "2024-03-06"),
      task("b", "2024-03-04"),
      task("c", "2024-02-28"),
      task("d", "2024-02-27"),
      task("e", null),
      task("f", "2024-01-01"),
    ]),
  );
  assert.equal(s.current, 2);
  assert.equal(s.previous, 2);
  assert.equal(s.change, 0);
  assert.deepEqual(
    s.week.map((d) => d.value),
    [0, 0, 0, 0, 1, 0, 1],
  );
});

test("focus adds up minutes and reads them as hours", () => {
  const s = summarizeMetric(
    weeklyMetrics.pomodoro,
    input([focus("1", "2024-03-05", 25), focus("2", "2024-03-05", 50), focus("3", "2024-03-01", 25)]),
  );
  assert.equal(s.current, 100);
  assert.equal(s.previous, 0);
  assert.equal(s.change, 100);
  assert.equal(minutesLabel(100), "1 h 40 min");
  assert.equal(minutesLabel(120), "2 h");
  assert.equal(minutesLabel(45), "45 min");
});

test("water averages the days with drinks logged and counts days on goal", () => {
  const rows = [
    goal(2000),
    drink("1", "2024-03-06", 2000),
    drink("2", "2024-03-05", 1500),
    drink("3", "2024-03-05", 700),
    drink("4", "2024-03-04", 3000, true),
  ];
  const s = summarizeMetric(weeklyMetrics.water, input(rows));
  assert.equal(s.current, 2100);
  assert.equal(s.previous, null);
  assert.equal(s.goal, 2000);
  assert.equal(s.goalDays, 2);
  assert.equal(weeklyMetrics.water.format(s.current!, input(rows)), "2100 mL");
});

test("screen time averages measured days only, and is unmeasured without usage", () => {
  const usage = [
    usageDay("2024-03-06", 60),
    usageDay("2024-03-05", 120),
    usageDay("2024-03-04", 500, "unavailable"),
    usageDay("2024-02-28", 30),
  ];
  const s = summarizeMetric(weeklyMetrics.wellbeing, input([], usage));
  assert.equal(s.current, 90);
  assert.equal(s.previous, 30);
  assert.equal(s.week.filter((d) => d.value === null).length, 5);
  const none = summarizeMetric(weeklyMetrics.wellbeing, input([]));
  assert.equal(none.current, null);
  assert.equal(none.change, null);
});

test("the busiest day weighs each tool by its own best day and ignores screen time", () => {
  const rows = [
    task("a", "2024-03-04"),
    task("b", "2024-03-04"),
    task("c", "2024-03-05"),
    focus("1", "2024-03-05", 25),
  ];
  const usage = [usageDay("2024-03-01", 900)];
  const summaries = (["todo", "pomodoro", "wellbeing"] as const).map((id) => ({
    id,
    summary: summarizeMetric(weeklyMetrics[id], input(rows, usage)),
  }));
  // 5 Mar: half the best task day plus the only focus day beats 4 Mar.
  assert.equal(busiestDay(summaries), "2024-03-05");
  assert.equal(busiestDay([]), null);
});

// The expanded card returns to its tile. Positions come from two windows on
// Android, so the landing spot must be read in the popup layer's own frame.

const statusBar = 32;
// Android without edge to edge: positions start below the status bar, for the
// page and for the popup layer alike, while the popup draws from the top.
const androidNode = (x: number, y: number, width: number, height: number) => ({
  measureInWindow: (cb: (x: number, y: number, w: number, h: number) => void) =>
    setTimeout(() => cb(x, y - statusBar, width, height), 1),
});

test("the card lands on its tile in the popup's frame, status bar or not", async () => {
  const tileOnScreen = { x: 16, y: 350, width: 173, height: 162 };
  const tile = await measureTarget(
    androidNode(tileOnScreen.x, tileOnScreen.y, tileOnScreen.width, tileOnScreen.height),
  );
  const layer = await measureTarget(androidNode(0, 0, 390, 844));
  assert.deepEqual(tile, { ...tileOnScreen, y: tileOnScreen.y - statusBar });
  // Without the layer the card would land a status bar too high.
  assert.deepEqual(placeInLayer(tile!, layer), tileOnScreen);
  // Edge to edge: both start at the top, and nothing moves.
  assert.deepEqual(placeInLayer(tileOnScreen, { x: 0, y: 0, width: 390, height: 844 }), tileOnScreen);
  assert.deepEqual(placeInLayer(tileOnScreen, null), tileOnScreen);
});

test("measuring copes with web nodes, hidden nodes and platforms that never answer", async () => {
  const web = { getBoundingClientRect: () => ({ left: 24, top: 176, width: 232, height: 162 }) };
  assert.deepEqual(await measureTarget(web), { x: 24, y: 176, width: 232, height: 162 });
  const collapsed = { getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }) };
  assert.equal(await measureTarget(collapsed), null);
  assert.equal(await measureTarget({ measureInWindow: () => {} }), null);
  assert.equal(await measureTarget(null), null);
  assert.equal(sameRect({ x: 1, y: 2, width: 3, height: 4 }, { x: 1.2, y: 2, width: 3, height: 4 }), true);
  assert.equal(sameRect({ x: 1, y: 2, width: 3, height: 4 }, { x: 1, y: 40, width: 3, height: 4 }), false);
});

test("the week's line and the biggest change read each tool on its own scale", () => {
  const week = (values: (number | null)[]) =>
    values.map((value, i) => ({ date: `2024-03-0${i + 1}`, value }));
  const metric = (values: (number | null)[], previous: number | null, current: number) => ({
    current, previous, change: previous === null ? null : current - previous,
    week: week(values), before: [], goal: null, goalDays: null,
  });
  const tasks = { id: "todo", summary: metric([1, 2], 2, 3) };
  const focus = { id: "pomodoro", summary: metric([50, 0], 100, 50) };
  const spend = { id: "expenses", summary: metric([0, 900], 890, 900) };
  assert.deepEqual(dayFullness([tasks, focus, spend]), [
    { date: "2024-03-01", share: 0.75 },
    { date: "2024-03-02", share: 0.5 },
  ]);
  // Equal shares of 50%: the first wins. A 1% move is noise, a first week has no "before".
  assert.equal(biggestShift([spend, tasks, focus]), tasks);
  assert.equal(biggestShift([spend, { id: "new", summary: metric([4], null, 4) }]), null);
  assert.deepEqual(dayFullness([]), []);
});

test("one of something is not called several", () => {
  assert.equal(withNoun("1", "events planned"), "1 event planned");
  assert.equal(withNoun("1", "steps"), "1 step");
  assert.equal(withNoun("3", "tasks completed"), "3 tasks completed");
  assert.equal(withNoun("1 h", "focused"), "1 h focused");
});
