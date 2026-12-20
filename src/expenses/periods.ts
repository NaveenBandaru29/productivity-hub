import { formatDate } from "../hub/format-date";
import { dayKey, localDay, shiftDay } from "../reminders/model";
import type { DateRange } from "./ledger";

export const periodPresets = [
  "today",
  "week",
  "month",
  "lastMonth",
  "year",
  "custom",
] as const;
export type PeriodPreset = (typeof periodPresets)[number];
export const periodNames: Record<PeriodPreset, string> = {
  today: "Today",
  week: "This week",
  month: "This month",
  lastMonth: "Last month",
  year: "This year",
  custom: "Custom",
};
type PeriodPrefs = { weekStart: number; monthStart: number };

/** The financial month start on or before a date. Month start is 1–28, so it exists in every month. */
function monthFrom(year: number, month: number, start: number) {
  const d = new Date(year, month, start, 12);
  return dayKey(d);
}
function financialMonth(today: string, start: number, back = 0): DateRange {
  const [y, m, d] = today.split("-").map(Number);
  let month = m - 1 - (d < start ? 1 : 0) - back;
  const year = y + Math.floor(month / 12);
  month = ((month % 12) + 12) % 12;
  const from = monthFrom(year, month, start);
  const next = monthFrom(year, month + 1, start);
  return { from, through: shiftDay(next, -1) };
}

export function periodRange(
  preset: PeriodPreset,
  today: string,
  prefs: PeriodPrefs,
  custom?: DateRange,
): DateRange {
  switch (preset) {
    case "today":
      return { from: today, through: today };
    case "week": {
      const back = (localDay(today).getDay() - prefs.weekStart + 7) % 7;
      const from = shiftDay(today, -back);
      return { from, through: shiftDay(from, 6) };
    }
    case "month":
      return financialMonth(today, prefs.monthStart);
    case "lastMonth":
      return financialMonth(today, prefs.monthStart, 1);
    case "year": {
      const year = today.slice(0, 4);
      return { from: year + "-01-01", through: year + "-12-31" };
    }
    case "custom": {
      const { from, through } = custom ?? { from: today, through: today };
      return from <= through ? { from, through } : { from: through, through: from };
    }
  }
}

function daysBetween(range: DateRange) {
  return Math.round(
    (localDay(range.through).getTime() - localDay(range.from).getTime()) / 86_400_000,
  );
}
/** The period `back` steps before the chosen one. */
export function shiftPeriod(
  preset: PeriodPreset,
  today: string,
  prefs: PeriodPrefs,
  back: number,
  custom?: DateRange,
): DateRange {
  switch (preset) {
    case "today":
      return periodRange("today", shiftDay(today, -back), prefs);
    case "week":
      return periodRange("week", shiftDay(today, -7 * back), prefs);
    case "month":
      return financialMonth(today, prefs.monthStart, back);
    case "lastMonth":
      return financialMonth(today, prefs.monthStart, back + 1);
    case "year": {
      const year = String(Number(today.slice(0, 4)) - back);
      return { from: year + "-01-01", through: year + "-12-31" };
    }
    case "custom": {
      const range = periodRange("custom", today, prefs, custom);
      const length = daysBetween(range) + 1;
      return {
        from: shiftDay(range.from, -length * back),
        through: shiftDay(range.through, -length * back),
      };
    }
  }
}
/** `count` consecutive periods ending with the chosen one, oldest first. */
export function periodSeries(
  preset: PeriodPreset,
  today: string,
  prefs: PeriodPrefs,
  count: number,
  custom?: DateRange,
) {
  return Array.from({ length: count }, (_, i) =>
    shiftPeriod(preset, today, prefs, count - 1 - i, custom),
  );
}

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** A short label: "Dec 2026" for a calendar month, "2026" for a year, else dates. */
export function periodLabel({ from, through }: DateRange) {
  if (from === through) return formatDate(from);
  const [fy, fm, fd] = from.split("-");
  const last = shiftDay(through, 1);
  if (fd === "01" && last.endsWith("-01") && fm === through.slice(5, 7) && fy === through.slice(0, 4))
    return months[Number(fm) - 1] + " " + fy;
  if (from.endsWith("-01-01") && through === fy + "-12-31") return fy;
  const short = (key: string) => formatDate(key).slice(0, 6);
  return short(from) + " – " + short(through);
}
/** A compact bar label for one period of a series. */
export function seriesLabel(preset: PeriodPreset, range: DateRange) {
  if (preset === "year") return range.from.slice(0, 4);
  if (preset === "month" || preset === "lastMonth") {
    const [, m] = range.through.split("-");
    return months[Number(m) - 1];
  }
  return formatDate(range.from).slice(0, 6);
}
