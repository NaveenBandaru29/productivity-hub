import { financeView } from "../expenses/ledger";
import { formatMoney } from "../expenses/money";
import type { Row } from "../hub/backup";
import { dayKey, matches, shiftDay } from "../reminders/model";
import { selectReminders } from "../reminders/records";
import { selectTodo } from "../todo/model";
import { selectPomodoro } from "../pomodoro/model";
import { selectPlanner } from "../planner/model";
import { countingVolume, preferences, volume } from "../water/hydration";
import { formatSteps, selectSteps } from "../steps/model";
import type { UsageDay } from "../wellbeing/usage";

/** What a module's weekly metric reads from. */
export interface WeeklyInput {
  rows: Row[];
  /** Local date key of the last day in the window. */
  today: string;
  /** Device usage days; empty where usage is not measured. */
  usage: readonly UsageDay[];
}

/** One value a day, oldest first. `null` means the day was not measured. */
export type DailyValues = { date: string; value: number | null }[];

export interface WeeklyMetric {
  /** Tile label, such as "Reminders done". */
  label: string;
  /** Row name in the daily rhythm grid. */
  short: string;
  /** Follows a day's value in its accessibility label. */
  noun: string;
  /** "total" adds the week up; "average" reads a typical day. */
  summary: "total" | "average";
  /** The last 14 days: the week before, then this week. */
  daily: (input: WeeklyInput) => DailyValues;
  /** A daily target the heat strip and tile can measure against. */
  goal?: (input: WeeklyInput) => number | null;
  format: (value: number, input: WeeklyInput) => string;
  /** Formats the values passed on the way to `target`, where they need care. */
  counting?: (target: number, input: WeeklyInput) => (value: number) => string;
  /** Shown instead of a value when no day was measured. */
  unmeasured?: string;
}

const span = 14;

export function windowDates(today: string, count = span) {
  return Array.from({ length: count }, (_, i) =>
    shiftDay(today, i - count + 1),
  );
}

function tally(
  today: string,
  entries: Iterable<{ date: string; value: number }>,
): DailyValues {
  const days = windowDates(today).map((date) => ({
    date,
    value: 0 as number | null,
  }));
  const byDate = new Map(days.map((d) => [d.date, d]));
  for (const { date, value } of entries) {
    const day = byDate.get(date);
    if (day) day.value = (day.value ?? 0) + value;
  }
  return days;
}

const localDate = (ms: number) => dayKey(new Date(ms));

export function minutesLabel(minutes: number) {
  const whole = Math.round(minutes);
  if (whole < 60) return whole + " min";
  const hours = Math.floor(whole / 60);
  return whole % 60 ? hours + " h " + (whole % 60) + " min" : hours + " h";
}

/** "1 event planned", but "3 events planned" and "25 min focused". */
export const withNoun = (value: string, noun: string) =>
  value + " " + (value === "1" ? noun.replace(/^(\w+)s\b/, "$1") : noun);

const count = (value: number) => String(Math.round(value));

export const weeklyMetrics = {
  reminders: {
    short: "Reminders",
    label: "Reminders done",
    noun: "reminders completed",
    summary: "total",
    daily: ({ rows, today }) => {
      const d = selectReminders(rows);
      return tally(
        today,
        [...d.events.values()]
          .filter(
            (e) =>
              e.completed &&
              !e.removed &&
              d.series.some((s) => s.id === e.series && matches(s, e.original)),
          )
          .map((e) => ({ date: localDate(e.completed!), value: 1 })),
      );
    },
    format: count,
  },
  calendar: {
    short: "Calendar",
    label: "Events planned",
    noun: "events planned",
    summary: "total",
    daily: ({ rows, today }) =>
      tally(
        today,
        selectPlanner(rows).events.map((e) => ({ date: e.value.date, value: 1 })),
      ),
    format: count,
  },
  todo: {
    short: "To-do",
    label: "Tasks done",
    noun: "tasks completed",
    summary: "total",
    daily: ({ rows, today }) =>
      tally(
        today,
        selectTodo(rows).tasks.flatMap((t) =>
          t.value.completed === null
            ? []
            : [{ date: localDate(t.value.completed), value: 1 }],
        ),
      ),
    format: count,
  },
  pomodoro: {
    short: "Focus",
    label: "Focused",
    noun: "focused",
    summary: "total",
    daily: ({ rows, today }) =>
      tally(
        today,
        selectPomodoro(rows).sessions.map((s) => ({
          date: localDate(s.value.endAt),
          value: s.value.minutes,
        })),
      ),
    format: minutesLabel,
  },
  wellbeing: {
    short: "Screen time",
    label: "Screen time a day",
    noun: "of screen time",
    summary: "average",
    daily: ({ usage, today }) => {
      const byDate = new Map(usage.map((d) => [d.date, d]));
      return windowDates(today).map((date) => {
        const day = byDate.get(date);
        return {
          date,
          value:
            day && day.coverage !== "unavailable" ? day.totalMs / 60000 : null,
        };
      });
    },
    format: minutesLabel,
    unmeasured: "Android only",
  },
  expenses: {
    short: "Expenses",
    label: "Spending",
    noun: "spent",
    summary: "total",
    // Expenses plus transfer fees, the same spending the Finance ledger counts.
    daily: ({ rows, today }) =>
      tally(
        today,
        financeView(rows).entries.flatMap((e) =>
          e.value.type === "income"
            ? []
            : [{ date: e.value.date, value: e.value.type === "expense" ? e.value.amount : e.value.fee }],
        ),
      ),
    format: (value, { rows }) => {
      const prefs = financeView(rows).prefs;
      return formatMoney(value, prefs, { hidden: prefs.hideAmounts });
    },
  },
  water: {
    short: "Water",
    label: "Water a day",
    noun: "of water",
    summary: "average",
    // A day with no drinks logged is unknown rather than dry, so the
    // average reads a logged day.
    daily: ({ rows, today }) =>
      tally(
        today,
        rows.flatMap((r) =>
          r.kind === "water.drink" && !r.deleted
            ? [{ date: r.value.day, value: r.value.ml }]
            : [],
        ),
      ).map((d) => (d.value ? d : { ...d, value: null })),
    goal: ({ rows }) => {
      let goal: number | null = null;
      for (const r of rows)
        if (r.kind === "water.goal" && !r.deleted) goal = r.value.ml;
      return goal;
    },
    unmeasured: "Nothing logged",
    format: (ml, { rows }) => {
      const { unit } = preferences(rows);
      return volume(Math.round(ml), unit) + " " + unit;
    },
    counting: (target, { rows }) => {
      const { unit } = preferences(rows);
      const format = countingVolume(Math.round(target), unit);
      return (ml) => format(ml) + " " + unit;
    },
  },
  steps: {
    short: "Steps",
    label: "Steps a day",
    noun: "steps",
    summary: "average",
    // A day without a total was not counted, so the average leaves it out.
    daily: ({ rows, today }) => {
      const { days } = selectSteps(rows);
      return windowDates(today).map((date) => ({
        date,
        value: days.get(date) ?? null,
      }));
    },
    goal: ({ rows }) => selectSteps(rows).goal,
    unmeasured: "Nothing counted",
    format: formatSteps,
  },
} satisfies Record<string, WeeklyMetric>;

export interface MetricSummary {
  /** This week's total or daily average; `null` when nothing was measured. */
  current: number | null;
  previous: number | null;
  /** `current - previous`, when both weeks were measured. */
  change: number | null;
  /** This week's seven days, oldest first. */
  week: DailyValues;
  /** The seven days before, oldest first. */
  before: DailyValues;
  /** Days this week that met the goal, when the metric has one. */
  goalDays: number | null;
  goal: number | null;
}

function reduce(values: DailyValues, summary: WeeklyMetric["summary"]) {
  const measured = values.flatMap((d) => (d.value === null ? [] : [d.value]));
  if (!measured.length) return null;
  const total = measured.reduce((n, v) => n + v, 0);
  return summary === "total" ? total : total / measured.length;
}

export function summarizeMetric(
  metric: WeeklyMetric,
  input: WeeklyInput,
): MetricSummary {
  const days = metric.daily(input);
  const week = days.slice(-7);
  const current = reduce(week, metric.summary);
  const previous = reduce(days.slice(0, -7), metric.summary);
  const goal = metric.goal?.(input) ?? null;
  return {
    current,
    previous,
    change: current !== null && previous !== null ? current - previous : null,
    week,
    before: days.slice(0, -7),
    goal,
    goalDays:
      goal === null
        ? null
        : week.filter((d) => d.value !== null && d.value >= goal).length,
  };
}

/**
 * How full each day was, from 0 to 1. Each metric is weighed against its own
 * best day, so a long focus session and a short task count alike.
 * Spending, screen time and steps do not count toward productivity.
 */
export function dayFullness(
  summaries: readonly { id: string; summary: MetricSummary }[],
) {
  const dates = summaries[0]?.summary.week.map((d) => d.date) ?? [];
  const scores = new Map(dates.map((date) => [date, 0]));
  let counted = 0;
  for (const { id, summary } of summaries) {
    if (id === "wellbeing" || id === "expenses" || id === "steps") continue;
    const max = Math.max(0, ...summary.week.map((d) => d.value ?? 0));
    if (max <= 0) continue;
    counted++;
    for (const d of summary.week)
      scores.set(d.date, (scores.get(d.date) ?? 0) + (d.value ?? 0) / max);
  }
  return [...scores].map(([date, score]) => ({
    date,
    share: counted ? score / counted : 0,
  }));
}

/** The fullest day this week; the earlier one on a tie. */
export function busiestDay(
  summaries: readonly { id: string; summary: MetricSummary }[],
) {
  let best: { date: string; share: number } | null = null;
  for (const day of dayFullness(summaries))
    if (day.share > 0 && (!best || day.share > best.share)) best = day;
  return best?.date ?? null;
}

/** The metric that moved most against the week before, relative to its size. */
export function biggestShift<T extends { summary: MetricSummary }>(views: readonly T[]) {
  let best: { view: T; size: number } | null = null;
  for (const view of views) {
    const { change, previous } = view.summary;
    if (!change || !previous) continue;
    const size = Math.abs(change) / previous;
    if (size >= 0.05 && (!best || size > best.size)) best = { view, size };
  }
  return best?.view ?? null;
}
