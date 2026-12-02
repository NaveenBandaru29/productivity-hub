import { z } from "zod";
import type { Row } from "../hub/backup";
import { dateSchema, shiftDay, timeSchema } from "../reminders/model";

const amount = z.number().int().positive().max(99999);
const base = {
  id: z.string().min(1),
  updated: z.number().int().nonnegative(),
  deleted: z.boolean(),
};
export const waterRecords = [
  z.object({
    ...base,
    kind: z.literal("water.drink"),
    value: z.object({
      day: dateSchema,
      time: timeSchema,
      loggedAt: z.number().int().nonnegative(),
      ml: amount,
    }),
  }),
  z.object({
    ...base,
    id: z.literal("daily"),
    kind: z.literal("water.goal"),
    value: z.object({ ml: amount }),
  }),
  z.object({
    ...base,
    id: z.literal("settings"),
    kind: z.literal("water.preferences"),
    value: z.object({
      unit: z.enum(["mL", "L"]),
      alerts: z.boolean(),
      times: z
        .array(timeSchema)
        .max(6)
        .refine((times) => new Set(times).size === times.length),
    }),
  }),
] as const;

export const waterTables = {
  "water.drink": "water_drinks",
  "water.goal": "water_goals",
  "water.preferences": "water_preferences",
} as const;
export const waterMigration = Object.values(waterTables)
  .map(
    (table) =>
      `CREATE TABLE IF NOT EXISTS ${table} (id TEXT PRIMARY KEY, updated INTEGER NOT NULL, body TEXT NOT NULL);`,
  )
  .join("");

export function parseMl(text: string) {
  const number = Number(text.trim());
  return /^\d+$/.test(text.trim()) && amount.safeParse(number).success
    ? number
    : null;
}

export function summarizeWater(rows: Row[], today: string) {
  const week = Array.from({ length: 7 }, (_, i) => ({
    day: shiftDay(today, i - 6),
    ml: 0,
  }));
  const byDay = new Map(week.map((day) => [day.day, day]));
  const drinks: Extract<Row, { kind: "water.drink" }>[] = [];
  let goal: number | null = null;
  for (const row of rows) {
    if (row.deleted) continue;
    if (row.kind === "water.goal") goal = row.value.ml;
    if (row.kind !== "water.drink") continue;
    const bucket = byDay.get(row.value.day);
    if (bucket) bucket.ml += row.value.ml;
    if (row.value.day === today) drinks.push(row);
  }
  drinks.sort(
    (a, b) => b.value.loggedAt - a.value.loggedAt || a.id.localeCompare(b.id),
  );
  return { week, drinks, goal, todayMl: week[6].ml };
}
