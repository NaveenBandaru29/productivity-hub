import { z } from "zod";
import type { Row } from "../hub/backup";
import { dateSchema, dayKey, shiftDay } from "../reminders/model";

export const defaultGoal = 8000;
/** Play services keeps ten days, today included. */
export const keptDays = 10;

const goalAmount = z.number().int().min(100).max(100000);
const base = {
  id: z.string().min(1),
  updated: z.number().int().nonnegative(),
  deleted: z.boolean(),
};
export const stepRecords = [
  z.object({
    ...base,
    kind: z.literal("steps.day"),
    value: z.object({
      day: dateSchema,
      steps: z.number().int().positive().max(999999),
    }),
  }),
  z.object({
    ...base,
    id: z.literal("daily"),
    kind: z.literal("steps.goal"),
    value: z.object({ steps: goalAmount }),
  }),
] as const;

export const stepTables = {
  "steps.day": "steps_days",
  "steps.goal": "steps_goals",
} as const;
export const stepMigration = Object.values(stepTables)
  .map(
    (table) =>
      `CREATE TABLE IF NOT EXISTS ${table} (id TEXT PRIMARY KEY, updated INTEGER NOT NULL, body TEXT NOT NULL);`,
  )
  .join("");

/** Steps counted in the hour that begins at `start`, in epoch milliseconds. */
export type StepHour = { start: number; steps: number };

export function parseGoal(text: string) {
  const digits = text.trim().replace(/[,\s]/g, "");
  const number = Number(digits);
  return /^\d+$/.test(digits) && goalAmount.safeParse(number).success
    ? number
    : null;
}

export const formatSteps = (steps: number) =>
  Math.round(steps).toLocaleString();

/** Fits above a narrow chart bar: 940, 8.2k, 12k. */
export function shortSteps(steps: number) {
  if (steps < 1000) return String(steps);
  const thousands = Math.floor(steps / 100) / 10;
  return (thousands < 10 ? thousands : Math.floor(thousands)) + "k";
}

/** Local midnight at the start of the oldest day Play services still holds. */
export function readFrom(now: Date) {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - (keptDays - 1));
  return start;
}

/**
 * The days a reading adds to. A saved day never goes down: a new
 * subscription starts from zero, and the higher total was really walked.
 */
export function mergeReading(rows: Row[], hours: readonly StepHour[]): Row[] {
  const totals = new Map<string, number>();
  for (const { start, steps } of hours) {
    if (!(steps > 0)) continue;
    const day = dayKey(new Date(start));
    totals.set(day, (totals.get(day) ?? 0) + Math.round(steps));
  }
  const saved = selectSteps(rows).days;
  return [...totals]
    .filter(([day, steps]) => steps > (saved.get(day) ?? 0))
    .map(([day, steps]) => ({
      kind: "steps.day" as const,
      id: day,
      updated: 0,
      deleted: false,
      value: { day, steps },
    }));
}

export function selectSteps(rows: Row[]) {
  const days = new Map<string, number>();
  let goal = defaultGoal;
  for (const row of rows) {
    if (row.deleted) continue;
    if (row.kind === "steps.goal") goal = row.value.steps;
    if (row.kind === "steps.day") days.set(row.value.day, row.value.steps);
  }
  return { days, goal };
}

export function summarizeSteps(rows: Row[], today: string) {
  const { days, goal } = selectSteps(rows);
  const reached = (day: string) => (days.get(day) ?? 0) >= goal;
  const week = Array.from({ length: 7 }, (_, i) => {
    const day = shiftDay(today, i - 6);
    return { day, steps: days.get(day) ?? null };
  });
  const counted = week.flatMap((d) => (d.steps === null ? [] : [d.steps]));
  // Yesterday's streak stays until today is over.
  let streak = 0;
  let cursor = reached(today) ? today : shiftDay(today, -1);
  while (reached(cursor)) {
    streak++;
    cursor = shiftDay(cursor, -1);
  }
  return {
    goal,
    week,
    streak,
    today: days.get(today) ?? 0,
    average: counted.length
      ? Math.round(counted.reduce((sum, n) => sum + n, 0) / counted.length)
      : null,
    goalDays: week.filter((d) => reached(d.day)).length,
    counted: counted.length,
    hasHistory: days.size > 0,
  };
}
export type StepSummary = ReturnType<typeof summarizeSteps>;
