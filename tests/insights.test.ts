import test from "node:test";
import assert from "node:assert/strict";
import type { Row } from "../src/hub/backup";
import { blankTask } from "../src/todo/model";
import type { UsageDay } from "../src/wellbeing/usage";
import {
  busiestDay,
  minutesLabel,
  summarizeMetric,
  weeklyMetrics,
  windowDates,
  type WeeklyInput,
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
