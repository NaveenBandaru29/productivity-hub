import test from "node:test";
import assert from "node:assert/strict";
import { backupSchema, encodeBackup, recordSchema, type Row } from "../src/hub/backup";
import {
  agendaFor,
  blankEvent,
  calendarGrid,
  dayRow,
  defaultEnd,
  eventRow,
  formatDuration,
  markedDays,
  overlaps,
  pageFrom,
  plannedEventAlerts,
  plannedWeek,
  selectPlanner,
  upcomingToday,
  type EventRow,
  type PlannerEvent,
} from "../src/planner/model";
import { blankTask, type Task } from "../src/todo/model";

const today = "2024-03-06"; // A Wednesday.
function event(id: string, patch: Partial<PlannerEvent> = {}): EventRow {
  return eventRow(id, { ...blankEvent(today, 1), title: "Event " + id, ...patch }) as EventRow;
}
function task(id: string, patch: Partial<Task> = {}): Row {
  return {
    kind: "todo.task",
    id,
    updated: 1,
    deleted: false,
    value: { ...blankTask(1), title: "Task " + id, ...patch },
  };
}
const series = "6f1c2a52-6d6b-4d36-9a59-7b8d6c3e2a10";
const reminder = (time: string | null, date = today): Row => ({
  kind: "reminders.series",
  id: series,
  updated: 1,
  deleted: false,
  value: {
    id: series,
    details: { title: "Call mum", date, time, note: "", list: null, star: false },
    rule: { kind: "once" },
    end: null,
  },
});
const local = (date: string, time: string) => new Date(date + "T" + time).getTime();
const focus = (id: string, start: number, minutes = 25): Row => ({
  kind: "pomodoro.session",
  id,
  updated: 1,
  deleted: false,
  value: { startAt: start, endAt: start + minutes * 60_000, minutes, task: null, taskTitle: null },
});

test("event records keep times within a day and alerts to timed events", () => {
  assert.equal(recordSchema.safeParse(event("1")).success, true);
  assert.equal(recordSchema.safeParse(event("1", { start: "09:00", end: "10:30", alert: 15 })).success, true);
  assert.equal(recordSchema.safeParse(event("1", { start: "09:00", end: "09:00" })).success, false);
  assert.equal(recordSchema.safeParse(event("1", { start: "09:00", end: "08:00" })).success, false);
  assert.equal(recordSchema.safeParse(event("1", { end: "10:00" })).success, false);
  assert.equal(recordSchema.safeParse(event("1", { alert: 5 })).success, false);
  assert.equal(recordSchema.safeParse(event("1", { start: "09:00", alert: 7 })).success, false);
  assert.equal(recordSchema.safeParse(event("1", { title: " " })).success, false);
  assert.equal(recordSchema.safeParse(event("1", { date: "2023-02-29" })).success, false);
  const plan = dayRow({ date: today, top: ["a", "b", "c"], note: "" });
  assert.equal(recordSchema.safeParse(plan).success, true);
  assert.equal(recordSchema.safeParse({ ...plan, id: "2024-03-07" }).success, false);
  assert.equal(
    recordSchema.safeParse(dayRow({ date: today, top: ["a", "b", "c", "d"], note: "" })).success,
    false,
  );
  assert.equal(recordSchema.safeParse(dayRow({ date: today, top: ["a", "a"], note: "" })).success, false);
});

test("time helpers keep a default hour inside the day and format durations", () => {
  assert.equal(defaultEnd("09:30"), "10:30");
  assert.equal(defaultEnd("23:30"), "23:59");
  assert.equal(defaultEnd("23:59"), null);
  assert.equal(formatDuration(45), "45 min");
  assert.equal(formatDuration(60), "1 h");
  assert.equal(formatDuration(150), "2 h 30 min");
});

test("overlapping timed events are flagged, touching ones are not", () => {
  const rows = [
    event("a", { start: "09:00", end: "10:00" }),
    event("b", { start: "09:30", end: "11:00" }),
    event("c", { start: "11:00", end: "12:00" }),
    event("d"),
    event("e", { start: "09:45", date: "2024-03-07" }),
  ];
  const { events } = selectPlanner(rows);
  const ids = (id: string) => overlaps(events, events.find((e) => e.id === id)!).map((e) => e.id);
  assert.deepEqual(ids("a"), ["b"]);
  assert.deepEqual(ids("b"), ["a"]);
  assert.deepEqual(ids("c"), []);
  assert.deepEqual(ids("d"), []);
});

test("a day's agenda joins events, reminders, tasks and focus rounds", () => {
  const rows = [
    event("lunch", { start: "12:00", end: "13:00" }),
    event("trip"),
    event("other", { date: "2024-03-07", start: "08:00" }),
    reminder("08:30"),
    task("due", { due: today }),
    task("late", { due: "2024-03-01" }),
    task("later", { due: "2024-03-09" }),
    task("done", { due: today, completed: 5 }),
    focus("f1", local(today, "10:00")),
    focus("f2", local("2024-03-05", "10:00")),
  ];
  const now = new Date(today + "T07:00");
  const agenda = agendaFor(rows, today, today, now);
  assert.deepEqual(
    agenda.allDay.map((e) => e.kind + ":" + e.title),
    ["event:Event trip", "task:Task done", "task:Task due", "task:Task late"],
  );
  assert.deepEqual(
    agenda.timed.map((e) => e.time + " " + e.kind),
    ["08:30 reminder", "10:00 focus", "12:00 event"],
  );
  assert.equal(agenda.planned, 60);
  const late = agenda.allDay.find((e) => e.title === "Task late");
  assert.equal(late?.kind === "task" && late.overdue, true);
  // Another date shows only its own entries.
  const tomorrow = agendaFor(rows, "2024-03-07", today, now);
  assert.deepEqual([...tomorrow.allDay, ...tomorrow.timed].map((e) => e.title), ["Event other"]);
  const past = agendaFor(rows, "2024-03-01", today, now);
  assert.deepEqual(past.allDay.map((e) => e.title), ["Task late"]);
});

test("marked days cover events, reminders and open tasks in the grid", () => {
  const rows = [
    event("1", { date: "2024-03-04" }),
    reminder(null, "2024-03-05"),
    task("open", { due: "2024-03-08" }),
    task("closed", { due: "2024-03-09", completed: 1 }),
    event("outside", { date: "2024-03-20" }),
  ];
  const { start, days } = calendarGrid(today, false);
  assert.equal(start, "2024-03-04");
  assert.equal(days, 7);
  assert.deepEqual([...markedDays(rows, start, days)].sort(), ["2024-03-04", "2024-03-05", "2024-03-08"]);
});

test("month grids start on Monday and page by month or week", () => {
  // March 2024 starts on a Friday and has 31 days: 4 lead days + 31 = 35.
  assert.deepEqual(calendarGrid("2024-03-15", true), { start: "2024-02-26", days: 35 });
  assert.equal(pageFrom("2024-03-15", true, 1), "2024-04-01");
  assert.equal(pageFrom("2024-03-15", true, -1), "2024-02-01");
  assert.equal(pageFrom("2024-03-15", false, 1), "2024-03-22");
});

test("day plans drop deleted tasks and default to an empty plan", () => {
  const rows = [task("a"), { ...task("b"), deleted: true }, dayRow({ date: today, top: ["a", "b"], note: "Hi" })];
  const planner = selectPlanner(rows);
  assert.deepEqual(planner.day(today), { date: today, top: ["a"], note: "Hi" });
  assert.deepEqual(planner.day("2024-03-07"), { date: "2024-03-07", top: [], note: "" });
});

test("events linked to a deleted task lose the link", () => {
  const rows = [event("1", { task: "gone" }), event("2", { task: "a" }), task("a")];
  assert.deepEqual(selectPlanner(rows).events.map((e) => e.value.task), [null, "a"]);
});

test("alerts come before the start, skip the past and sort soonest first", () => {
  const rows = [
    event("a", { start: "09:00", end: "10:00", alert: 15 }),
    event("b", { start: "08:00", alert: 0 }),
    event("c", { start: "07:00", alert: 0 }),
    event("d", { start: "11:00" }),
    { ...event("e", { start: "12:00", alert: 0 }), deleted: true },
  ];
  const alerts = plannedEventAlerts(rows, local(today, "07:30"));
  assert.deepEqual(
    alerts.map((a) => [a.title, a.at]),
    [
      ["Event b", local(today, "08:00")],
      ["Event a", local(today, "08:45")],
    ],
  );
  assert.equal(alerts[1].id, "planner/a/" + local(today, "08:45"));
  assert.equal(plannedEventAlerts(rows, 0, 1).length, 1);
});

test("upcoming events and the planned week", () => {
  const rows = [
    event("past", { start: "07:00", end: "08:00" }),
    event("now", { start: "09:00", end: "10:00" }),
    event("later", { start: "15:00" }),
    event("allday"),
    event("old", { date: "2024-02-28", start: "09:00", end: "11:00" }),
    event("week", { date: "2024-03-01", start: "09:00", end: "11:00" }),
  ];
  assert.deepEqual(
    upcomingToday(rows, today, new Date(today + "T09:30")).map((e) => e.id),
    ["now", "later"],
  );
  const week = plannedWeek(rows, today);
  assert.equal(week.days[0].date, "2024-02-29");
  assert.deepEqual(week.days.map((d) => d.count), [0, 1, 0, 0, 0, 0, 4]);
  assert.equal(week.days[1].minutes, 120);
  assert.equal(week.total, 6);
});

test("backups with planner rows use version 11 and older versions reject them", () => {
  const encoded = JSON.parse(
    encodeBackup([event("1", { start: "09:00", end: "10:00", alert: 5 }), dayRow({ date: today, top: [], note: "x" })]),
  );
  assert.equal(encoded.version, 11);
  assert.equal(backupSchema.safeParse(encoded).success, true);
  assert.equal(backupSchema.safeParse({ ...encoded, version: 10 }).success, false);
  assert.equal(JSON.parse(encodeBackup([task("1")])).version, 9);
});
