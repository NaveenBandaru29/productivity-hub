import type { Row } from "../hub/backup";
import { dayKey, shiftDay } from "../reminders/model";
import { parseMl } from "./model";

type PreferencesRow = Extract<Row, { kind: "water.preferences" }>;
export type Preferences = PreferencesRow["value"];
export type Drink = Extract<Row, { kind: "water.drink" }>;
export type Unit = Preferences["unit"];
export const defaultPreferences: Preferences = {
  unit: "mL",
  alerts: false,
  times: [],
};

export function preferences(rows: Row[]): Preferences {
  const record = rows.find(
    (r): r is PreferencesRow => r.kind === "water.preferences" && !r.deleted,
  );
  return record?.value ?? defaultPreferences;
}

export function volume(ml: number, unit: Unit) {
  return unit === "L" ? String(ml / 1000) : String(ml);
}

/**
 * The unit of a figure in the Water header, where anything above a litre reads
 * in litres even when amounts are kept in mL.
 */
export function headlineUnit(ml: number, unit: Unit): Unit {
  return ml > 1000 ? "L" : unit;
}

/** Formats the amounts passed on the way to `target` with as many decimals. */
export function countingVolume(target: number, unit: Unit) {
  const decimals = volume(target, unit).split(".")[1]?.length ?? 0;
  return (ml: number) =>
    unit === "L" ? (ml / 1000).toFixed(decimals) : volume(ml, unit);
}

export function readVolume(text: string, unit: Unit) {
  if (unit === "mL") return parseMl(text);
  const input = text.trim().replace(",", ".");
  if (!/^(?:\d+(?:\.\d{1,3})?|\.\d{1,3})$/.test(input)) return null;
  return parseMl(String(Math.round(Number(input) * 1000)));
}

export function hydrationHistory(rows: Row[], today: string) {
  const days = new Map<string, { ml: number; drinks: Drink[] }>();
  for (const row of rows) {
    if (row.deleted || row.kind !== "water.drink" || row.value.day > today)
      continue;
    const day = days.get(row.value.day) ?? { ml: 0, drinks: [] };
    day.ml += row.value.ml;
    day.drinks.push(row);
    days.set(row.value.day, day);
  }
  for (const day of days.values())
    day.drinks.sort(
      (a, b) => b.value.loggedAt - a.value.loggedAt || a.id.localeCompare(b.id),
    );
  let streak = 0;
  let cursor = days.has(today) ? today : shiftDay(today, -1);
  while (days.has(cursor)) {
    streak++;
    cursor = shiftDay(cursor, -1);
  }
  return { days, streak, dates: [...days.keys()].sort().reverse() };
}

export function reportDays(
  today: string,
  days: ReadonlyMap<string, { ml: number }>,
  count = 7,
) {
  return Array.from({ length: count }, (_, offset) => {
    const day = shiftDay(today, -offset);
    return { day, ml: days.get(day)?.ml ?? 0 };
  });
}

// Reconstruct each occurrence in local wall time, including the day after a clock change.
export function nextWaterReminder(prefs: Preferences, now: Date) {
  if (!prefs.alerts || !prefs.times.length) return null;
  const next = prefs.times
    .map((time) => {
      const [h, m] = time.split(":").map(Number);
      const at = new Date(now);
      at.setHours(h, m, 0, 0);
      if (at <= now) {
        at.setDate(at.getDate() + 1);
        at.setHours(h, m, 0, 0);
      }
      return at;
    })
    .sort((a, b) => +a - +b)[0];
  return { at: next, day: dayKey(next) };
}
