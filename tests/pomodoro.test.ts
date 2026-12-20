import test from "node:test";
import assert from "node:assert/strict";
import { backupSchema, encodeBackup, recordSchema, type Row } from "../src/hub/backup";
import {
  afterPhase,
  choosePhase,
  clock,
  dayStats,
  defaultSettings,
  focusWeek,
  idleTimer,
  pauseTimer,
  plannedAlerts,
  progress,
  remainingMs,
  resetTimer,
  selectPomodoro,
  sessionRow,
  settingsRow,
  settle,
  skipTimer,
  startTimer,
  timerRow,
  timerSchema,
  type PomodoroSettings,
  type SessionRow,
} from "../src/pomodoro/model";

const min = 60_000;
const s: PomodoroSettings = { ...defaultSettings, autoBreaks: false, autoFocus: false };

test("a new timer is an idle focus round at the configured length", () => {
  const { timer, settings, sessions } = selectPomodoro([]);
  assert.deepEqual(settings, defaultSettings);
  assert.equal(timer.phase, "focus");
  assert.equal(timer.status, "idle");
  assert.equal(timer.remaining, 25 * min);
  assert.equal(sessions.length, 0);
  assert.equal(clock(timer.remaining), "25:00");
  assert.equal(clock(61_001), "1:02");
});

test("start, pause and resume keep the remaining time", () => {
  let t = startTimer(idleTimer("focus", 0, s), 1_000);
  assert.equal(t.status, "running");
  assert.equal(t.endsAt, 1_000 + 25 * min);
  assert.equal(remainingMs(t, 1_000 + 5 * min), 20 * min);
  assert.ok(Math.abs(progress(t, 1_000 + 5 * min) - 0.2) < 1e-9);
  t = pauseTimer(t, 1_000 + 5 * min);
  assert.equal(t.status, "paused");
  assert.equal(t.endsAt, null);
  assert.equal(remainingMs(t, 1_000 + 60 * min), 20 * min);
  t = startTimer(t, 100 * min);
  assert.equal(t.endsAt, 120 * min);
  assert.equal(t.phaseStart, 1_000, "a resumed round keeps its first start");
  assert.equal(remainingMs(t, 0), 25 * min, "a stale clock never shows more than the phase length");
  assert.doesNotThrow(() => timerSchema.parse(t));
});

test("rounds cycle through short breaks to a long break and back", () => {
  let t = idleTimer("focus", 0, s);
  const seen: string[] = [];
  for (let i = 0; i < 9; i++) {
    t = afterPhase(t, s);
    seen.push(t.phase + t.round);
  }
  assert.deepEqual(seen, [
    "short1", "focus1", "short2", "focus2", "short3", "focus3", "long4", "focus0", "short1",
  ]);
  assert.equal(skipTimer(idleTimer("focus", 3, s), s).phase, "long");
  assert.equal(choosePhase(idleTimer("focus", 1, s), "long", s).round, 4);
  assert.equal(afterPhase(choosePhase(idleTimer("focus", 1, s), "long", s), s).round, 0);
});

test("reset and settings changes rebuild the phase from settings", () => {
  const running = startTimer(idleTimer("short", 2, s, "task-1"), 0);
  const reset = resetTimer(running, { ...s, shortMinutes: 10 });
  assert.equal(reset.status, "idle");
  assert.equal(reset.remaining, 10 * min);
  assert.equal(reset.round, 2);
  assert.equal(reset.task, "task-1");
  assert.equal(idleTimer("focus", 7, { ...s, rounds: 3 }).round, 3);
});

test("settle logs a finished focus round and waits when auto-start is off", () => {
  const t = startTimer(idleTimer("focus", 0, s, "t1"), 0);
  const early = settle(t, s, 24 * min);
  assert.equal(early.timer, t);
  assert.equal(early.logged.length, 0);
  const done = settle(t, s, 26 * min, (id) => (id === "t1" ? "Write report" : null));
  assert.deepEqual(done.logged, [
    { startAt: 0, endAt: 25 * min, minutes: 25, task: "t1", taskTitle: "Write report" },
  ]);
  assert.equal(done.timer.phase, "short");
  assert.equal(done.timer.status, "idle");
  assert.equal(done.timer.round, 1);
  assert.equal(done.timer.task, "t1");
});

test("auto-start chains from the phase end but never credits an unattended focus round", () => {
  const auto = { ...s, autoBreaks: true, autoFocus: true };
  const t = startTimer(idleTimer("focus", 0, auto), 0);
  // 2 minutes into the auto-started break.
  const a = settle(t, auto, 27 * min);
  assert.equal(a.logged.length, 1);
  assert.equal(a.timer.phase, "short");
  assert.equal(a.timer.status, "running");
  assert.equal(a.timer.endsAt, 30 * min);
  // 10 minutes into the next focus round.
  const b = settle(t, auto, 40 * min);
  assert.equal(b.logged.length, 1);
  assert.equal(b.timer.phase, "focus");
  assert.equal(b.timer.status, "running");
  assert.equal(b.timer.phaseStart, 30 * min);
  // Hours later: the break passed and the next focus round waits idle.
  const c = settle(t, auto, 600 * min);
  assert.equal(c.logged.length, 1);
  assert.equal(c.timer.phase, "focus");
  assert.equal(c.timer.status, "idle");
  assert.equal(c.timer.round, 1);
  // A long break that passed resets the cycle.
  const long = startTimer(idleTimer("focus", 3, auto), 0);
  const d = settle(long, auto, 600 * min);
  assert.equal(d.timer.phase, "focus");
  assert.equal(d.timer.round, 0);
});

test("alerts follow the running phase and any auto-started ones", () => {
  const t = startTimer(idleTimer("focus", 0, s), 0);
  assert.deepEqual(plannedAlerts(idleTimer("focus", 0, s), s, 0), []);
  assert.deepEqual(plannedAlerts(t, { ...s, alerts: false }, 0), []);
  const manual = plannedAlerts(t, s, 0);
  assert.equal(manual.length, 1);
  assert.equal(manual[0].at, 25 * min);
  assert.equal(manual[0].title, "Focus round complete");
  assert.equal(manual[0].body, "Time for a 5-minute short break.");
  const chained = plannedAlerts(t, { ...s, autoBreaks: true }, 0);
  assert.deepEqual(chained.map((a) => a.at), [25 * min, 30 * min]);
  assert.equal(chained[0].body, "Your 5-minute short break has started.");
  assert.equal(chained[1].body, "Ready for the next focus round?");
  const loop = plannedAlerts(t, { ...s, autoBreaks: true, autoFocus: true }, 0);
  assert.deepEqual(loop.map((a) => a.at), [25 * min, 30 * min, 55 * min]);
  assert.equal(new Set(loop.map((a) => a.id)).size, 3);
});

const session = (id: string, endAt: number, minutes = 25, deleted = false): SessionRow => ({
  ...(sessionRow(id, { startAt: endAt - minutes * min, endAt, minutes, task: null, taskTitle: null }) as SessionRow),
  deleted,
});

test("daily and weekly counts use the local day of each round's end", () => {
  const dayOf = (ms: number) => "2024-03-" + String(1 + Math.floor(ms / 86_400_000)).padStart(2, "0");
  const day = 86_400_000;
  const { sessions } = selectPomodoro([
    session("a", 7 * day - 1),
    session("b", 6 * day + 3 * min, 50),
    session("c", 6 * day + 2 * min),
    session("d", 2 * day),
    session("e", 6 * day + 5 * min, 25, true),
  ]);
  assert.deepEqual(sessions.map((x) => x.id), ["a", "b", "c", "d"]);
  const today = dayStats(sessions, "2024-03-07", dayOf);
  assert.equal(today.count, 3);
  assert.equal(today.minutes, 100);
  const week = focusWeek(sessions, "2024-03-07", dayOf);
  assert.deepEqual(week.days.map((d) => d.count), [0, 0, 1, 0, 0, 0, 3]);
  assert.equal(week.days[0].date, "2024-03-01");
  assert.equal(week.total, 4);
});

test("records validate and backups carry settings and rounds but not the timer", () => {
  const rows: Row[] = [
    settingsRow({ ...defaultSettings, focusMinutes: 50 }),
    timerRow(startTimer(idleTimer("focus", 0, s), 0)),
    session("r1", 30 * min),
  ];
  for (const r of rows) assert.doesNotThrow(() => recordSchema.parse(r));
  assert.throws(() => recordSchema.parse({ ...rows[0], id: "other" }));
  assert.throws(() => recordSchema.parse({ ...rows[1], id: "other" }));
  assert.throws(() =>
    recordSchema.parse(timerRow({ ...idleTimer("focus", 0, s), status: "running" })),
  );
  assert.throws(() =>
    recordSchema.parse(sessionRow("x", { startAt: 5, endAt: 5, minutes: 25, task: null, taskTitle: null })),
  );
  assert.throws(() => recordSchema.parse(settingsRow({ ...defaultSettings, rounds: 1 })));

  const backup = JSON.parse(encodeBackup(rows));
  assert.equal(backup.version, 10);
  assert.deepEqual(backup.records.map((r: Row) => r.kind), ["pomodoro.settings", "pomodoro.session"]);
  assert.doesNotThrow(() => backupSchema.parse(backup));
  assert.throws(() => backupSchema.parse({ ...backup, version: 9 }), /Unexpected/);
  assert.throws(() => backupSchema.parse({ ...backup, records: [rows[1]] }), /Unexpected/);
  // The device-only timer alone does not raise the version.
  assert.notEqual(JSON.parse(encodeBackup([rows[1]])).version, 10);
  // To-do backups keep version 9.
  const task: Row = {
    kind: "todo.task",
    id: "t",
    updated: 1,
    deleted: false,
    value: { title: "T", note: "", due: null, priority: "none", list: null, subtasks: [], created: 1, completed: null },
  };
  assert.equal(JSON.parse(encodeBackup([task])).version, 9);
  assert.equal(JSON.parse(encodeBackup([task, rows[2]])).version, 10);
});
