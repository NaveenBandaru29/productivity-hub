import { z } from "zod";
import type { Row } from "../hub/backup";
import { shiftDay } from "../reminders/model";

const minute = 60_000;
const timestamp = z.number().int().nonnegative().max(8640000000000000);

export const phases = ["focus", "short", "long"] as const;
export type Phase = (typeof phases)[number];
export const phaseTitles: Record<Phase, string> = {
  focus: "Focus",
  short: "Short break",
  long: "Long break",
};

export const settingsSchema = z
  .object({
    focusMinutes: z.number().int().min(1).max(120),
    shortMinutes: z.number().int().min(1).max(60),
    longMinutes: z.number().int().min(1).max(60),
    /** Focus rounds before a long break. */
    rounds: z.number().int().min(2).max(8),
    autoBreaks: z.boolean(),
    autoFocus: z.boolean(),
    alerts: z.boolean(),
    dailyGoal: z.number().int().min(1).max(24),
  })
  .strict();
export type PomodoroSettings = z.infer<typeof settingsSchema>;
export const defaultSettings: PomodoroSettings = {
  focusMinutes: 25,
  shortMinutes: 5,
  longMinutes: 15,
  rounds: 4,
  autoBreaks: true,
  autoFocus: false,
  alerts: true,
  dailyGoal: 8,
};

/**
 * The timer on this device. `round` counts the focus rounds finished in the
 * current cycle, `length` is the phase's full length in ms, `remaining` is
 * what is left while idle or paused, and `endsAt` is set only while running.
 */
export const timerSchema = z
  .object({
    phase: z.enum(phases),
    round: z.number().int().min(0).max(8),
    status: z.enum(["idle", "running", "paused"]),
    length: z.number().int().positive().max(120 * minute),
    remaining: z.number().int().nonnegative().max(120 * minute),
    phaseStart: timestamp.nullable(),
    endsAt: timestamp.nullable(),
    task: z.string().min(1).nullable(),
  })
  .strict()
  .refine(
    (t) =>
      t.remaining <= t.length &&
      (t.status === "running"
        ? t.endsAt !== null && t.phaseStart !== null
        : t.endsAt === null) &&
      (t.status === "idle" ? t.phaseStart === null : true),
  );
export type Timer = z.infer<typeof timerSchema>;

/** One finished focus round. Breaks and skipped rounds are not logged. */
export const sessionSchema = z
  .object({
    startAt: timestamp,
    endAt: timestamp,
    minutes: z.number().int().min(1).max(120),
    task: z.string().min(1).nullable(),
    taskTitle: z.string().trim().min(1).max(200).nullable(),
  })
  .strict()
  .refine((s) => s.endAt > s.startAt);
export type Session = z.infer<typeof sessionSchema>;

const base = {
  id: z.string().min(1),
  updated: z.number().int().nonnegative(),
  deleted: z.boolean(),
};
export const pomodoroRecords = [
  z.object({ ...base, kind: z.literal("pomodoro.settings"), value: settingsSchema }),
  z.object({ ...base, kind: z.literal("pomodoro.timer"), value: timerSchema }),
  z.object({ ...base, kind: z.literal("pomodoro.session"), value: sessionSchema }),
] as const;

export const pomodoroTables = {
  "pomodoro.settings": "pomodoro_settings",
  "pomodoro.timer": "pomodoro_timer",
  "pomodoro.session": "pomodoro_sessions",
} as const;
export const pomodoroMigration = Object.values(pomodoroTables)
  .map(
    (table) =>
      `CREATE TABLE IF NOT EXISTS ${table} (id TEXT PRIMARY KEY, updated INTEGER NOT NULL, body TEXT NOT NULL);`,
  )
  .join("");

export type SessionRow = Extract<Row, { kind: "pomodoro.session" }>;
export const settingsId = "settings";
export const timerId = "current";

export function settingsRow(value: PomodoroSettings): Row {
  return { kind: "pomodoro.settings", id: settingsId, updated: 0, deleted: false, value };
}
export function timerRow(value: Timer): Row {
  return { kind: "pomodoro.timer", id: timerId, updated: 0, deleted: false, value };
}
export function sessionRow(id: string, value: Session): Row {
  return { kind: "pomodoro.session", id, updated: 0, deleted: false, value };
}

export function phaseMs(phase: Phase, settings: PomodoroSettings) {
  const minutes =
    phase === "focus"
      ? settings.focusMinutes
      : phase === "short"
        ? settings.shortMinutes
        : settings.longMinutes;
  return minutes * minute;
}

export function idleTimer(
  phase: Phase,
  round: number,
  settings: PomodoroSettings,
  task: string | null = null,
): Timer {
  const length = phaseMs(phase, settings);
  return {
    phase,
    round: Math.min(round, settings.rounds),
    status: "idle",
    length,
    remaining: length,
    phaseStart: null,
    endsAt: null,
    task,
  };
}

export function selectPomodoro(rows: readonly Row[]) {
  let settings = defaultSettings;
  let timer: Timer | null = null;
  const sessions: SessionRow[] = [];
  for (const row of rows) {
    if (row.deleted) continue;
    if (row.kind === "pomodoro.settings") settings = row.value;
    if (row.kind === "pomodoro.timer") timer = row.value;
    if (row.kind === "pomodoro.session") sessions.push(row);
  }
  sessions.sort((a, b) => b.value.endAt - a.value.endAt || a.id.localeCompare(b.id));
  return { settings, timer: timer ?? idleTimer("focus", 0, settings), sessions };
}

export function remainingMs(timer: Timer, now: number) {
  return timer.status === "running"
    ? Math.max(0, Math.min(timer.length, (timer.endsAt ?? now) - now))
    : timer.remaining;
}

export function progress(timer: Timer, now: number) {
  return 1 - remainingMs(timer, now) / timer.length;
}

/** The idle phase that follows the timer's current one. */
export function afterPhase(timer: Timer, settings: PomodoroSettings): Timer {
  if (timer.phase === "focus") {
    const round = timer.round + 1;
    return idleTimer(round >= settings.rounds ? "long" : "short", round, settings, timer.task);
  }
  return idleTimer("focus", timer.phase === "long" ? 0 : timer.round, settings, timer.task);
}

export function startTimer(timer: Timer, now: number): Timer {
  if (timer.status === "running") return timer;
  return {
    ...timer,
    status: "running",
    phaseStart: timer.phaseStart ?? now,
    endsAt: now + timer.remaining,
  };
}

export function pauseTimer(timer: Timer, now: number): Timer {
  if (timer.status !== "running") return timer;
  return {
    ...timer,
    status: "paused",
    remaining: Math.max(1000, Math.min(timer.length, (timer.endsAt ?? now) - now)),
    endsAt: null,
  };
}

export function resetTimer(timer: Timer, settings: PomodoroSettings): Timer {
  return idleTimer(timer.phase, timer.round, settings, timer.task);
}

/** Moves to the next phase without logging the current one. */
export function skipTimer(timer: Timer, settings: PomodoroSettings): Timer {
  return afterPhase(timer, settings);
}

/** Picks a phase by hand. A long break or a new focus cycle restarts the rounds. */
export function choosePhase(timer: Timer, phase: Phase, settings: PomodoroSettings): Timer {
  return idleTimer(phase, phase === "long" ? settings.rounds : timer.round, settings, timer.task);
}

const autoStarts = (phase: Phase, settings: PomodoroSettings) =>
  phase === "focus" ? settings.autoFocus : settings.autoBreaks;

/**
 * Finishes every phase that ended by `now`. A finished focus round is logged.
 * Auto-started breaks begin where the previous phase ended, so a break that
 * has already passed is over too. A focus round only starts on its own if
 * it is still running now: a round nobody was there for is never credited.
 */
export function settle(
  timer: Timer,
  settings: PomodoroSettings,
  now: number,
  taskTitle: (id: string) => string | null = () => null,
) {
  const logged: Session[] = [];
  let current = timer;
  for (
    let step = 0;
    step < 4 && current.status === "running" && current.endsAt !== null && current.endsAt <= now;
    step++
  ) {
    const from = current.endsAt;
    if (current.phase === "focus")
      logged.push({
        startAt: Math.min(current.phaseStart ?? from - current.length, from - 1),
        endAt: from,
        minutes: Math.max(1, Math.round(current.length / minute)),
        task: current.task,
        taskTitle: current.task ? taskTitle(current.task) : null,
      });
    let next = afterPhase(current, settings);
    if (autoStarts(next.phase, settings)) {
      const endsAt = from + next.length;
      if (endsAt > now || next.phase !== "focus")
        next = { ...next, status: "running", phaseStart: from, endsAt };
    }
    current = next;
  }
  return { timer: current, logged };
}

export type PhaseAlert = { id: string; at: number; title: string; body: string };
export const alertPrefix = "pomodoro/";

function alertFor(ended: Timer, next: Timer, settings: PomodoroSettings, at: number): PhaseAlert {
  const auto = autoStarts(next.phase, settings);
  const minutes = Math.round(next.length / minute);
  if (ended.phase === "focus")
    return {
      id: alertPrefix + at,
      at,
      title: "Focus round complete",
      body: auto
        ? `Your ${minutes}-minute ${phaseTitles[next.phase].toLowerCase()} has started.`
        : `Time for a ${minutes}-minute ${phaseTitles[next.phase].toLowerCase()}.`,
    };
  return {
    id: alertPrefix + at,
    at,
    title: "Break over",
    body: auto ? "Your next focus round has started." : "Ready for the next focus round?",
  };
}

/** The phase-end alerts to schedule while the timer runs, following auto-start. */
export function plannedAlerts(timer: Timer, settings: PomodoroSettings, now: number): PhaseAlert[] {
  if (!settings.alerts || timer.status !== "running" || timer.endsAt === null) return [];
  const alerts: PhaseAlert[] = [];
  let current = timer;
  let at = timer.endsAt;
  for (let step = 0; step < 3; step++) {
    const next = afterPhase(current, settings);
    if (at > now) alerts.push(alertFor(current, next, settings, at));
    if (!autoStarts(next.phase, settings)) break;
    current = next;
    at += next.length;
  }
  return alerts;
}

export function dayStats(sessions: readonly SessionRow[], day: string, dayOf: (ms: number) => string) {
  const today = sessions.filter((s) => dayOf(s.value.endAt) === day);
  return {
    sessions: today,
    count: today.length,
    minutes: today.reduce((n, s) => n + s.value.minutes, 0),
  };
}

export function focusWeek(sessions: readonly SessionRow[], today: string, dayOf: (ms: number) => string) {
  const start = shiftDay(today, -6);
  const days = Array.from({ length: 7 }, (_, i) => ({ date: shiftDay(start, i), count: 0 }));
  const byDay = new Map(days.map((d) => [d.date, d]));
  for (const s of sessions) {
    const bucket = byDay.get(dayOf(s.value.endAt));
    if (bucket) bucket.count++;
  }
  return { days, total: sessions.length };
}

export function clock(ms: number) {
  const seconds = Math.ceil(ms / 1000);
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
}
