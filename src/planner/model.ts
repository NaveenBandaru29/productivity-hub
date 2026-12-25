import { z } from "zod";
import type { Row } from "../hub/backup";
import { selectPomodoro, type SessionRow } from "../pomodoro/model";
import { selectReminders } from "../reminders/records";
import {
  dateSchema,
  dayKey,
  itemsOn,
  localDay,
  scheduledDays,
  shiftDay,
  timeSchema,
  type Item,
} from "../reminders/model";
import { groupTasks, selectTodo, type TaskRow } from "../todo/model";

/** Minutes before the start that an event alert fires. */
export const alertOffsets = [0, 5, 10, 15, 30, 60] as const;
export const alertLabels: Record<(typeof alertOffsets)[number], string> = {
  0: "At start",
  5: "5 min before",
  10: "10 min before",
  15: "15 min before",
  30: "30 min before",
  60: "1 hour before",
};

/**
 * A planned block of time, or an all-day event when `start` is null. Events
 * stay within one local day; `end` needs a `start` and must come after it.
 */
export const eventSchema = z
  .object({
    title: z.string().trim().min(1).max(200),
    date: dateSchema,
    start: timeSchema.nullable(),
    end: timeSchema.nullable(),
    note: z.string().max(2000),
    /** A linked To-do task. */
    task: z.string().min(1).nullable(),
    alert: z
      .number()
      .int()
      .refine((n) => (alertOffsets as readonly number[]).includes(n))
      .nullable(),
    created: z.number().int().nonnegative(),
  })
  .strict()
  .refine(
    (e) =>
      (e.start !== null || (e.end === null && e.alert === null)) &&
      (e.end === null || (e.start !== null && e.end > e.start)),
  );
export type PlannerEvent = z.infer<typeof eventSchema>;

/** The plan for one local date: up to three To-do tasks and a note. */
export const daySchema = z
  .object({
    date: dateSchema,
    top: z
      .array(z.string().min(1))
      .max(3)
      .refine((ids) => new Set(ids).size === ids.length),
    note: z.string().max(2000),
  })
  .strict();
export type DayPlan = z.infer<typeof daySchema>;

const base = {
  id: z.string().min(1),
  updated: z.number().int().nonnegative(),
  deleted: z.boolean(),
};
export const plannerRecords = [
  z.object({ ...base, kind: z.literal("planner.event"), value: eventSchema }),
  z.object({ ...base, kind: z.literal("planner.day"), value: daySchema }),
] as const;

export const plannerTables = {
  "planner.event": "planner_events",
  "planner.day": "planner_days",
} as const;
export const plannerMigration = Object.values(plannerTables)
  .map(
    (table) =>
      `CREATE TABLE IF NOT EXISTS ${table} (id TEXT PRIMARY KEY, updated INTEGER NOT NULL, body TEXT NOT NULL);`,
  )
  .join("");

export type EventRow = Extract<Row, { kind: "planner.event" }>;
export type DayRow = Extract<Row, { kind: "planner.day" }>;

export function eventRow(id: string, value: PlannerEvent): Row {
  return { kind: "planner.event", id, updated: 0, deleted: false, value };
}
export function dayRow(value: DayPlan): Row {
  return { kind: "planner.day", id: value.date, updated: 0, deleted: false, value };
}
export function blankEvent(date: string, now: number): PlannerEvent {
  return {
    title: "",
    date,
    start: null,
    end: null,
    note: "",
    task: null,
    alert: null,
    created: now,
  };
}
export function blankDay(date: string): DayPlan {
  return { date, top: [], note: "" };
}

export function toMinutes(time: string) {
  return Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
}
export function fromMinutes(total: number) {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(total)));
  return (
    String(Math.floor(clamped / 60)).padStart(2, "0") +
    ":" +
    String(clamped % 60).padStart(2, "0")
  );
}
/** An end an hour after `start`, kept within the same day. */
export function defaultEnd(start: string) {
  const end = fromMinutes(toMinutes(start) + 60);
  return end > start ? end : null;
}
/** Minutes an event takes, or 0 for all-day and open-ended ones. */
export function duration(event: PlannerEvent) {
  return event.start && event.end ? toMinutes(event.end) - toMinutes(event.start) : 0;
}
export function formatDuration(minutes: number) {
  const h = Math.floor(minutes / 60),
    m = minutes % 60;
  return h && m ? h + " h " + m + " min" : h ? h + " h" : m + " min";
}

export function selectPlanner(rows: readonly Row[]) {
  const events: EventRow[] = [];
  const days = new Map<string, DayPlan>();
  const tasks = new Set<string>();
  for (const row of rows) {
    if (row.deleted) continue;
    if (row.kind === "planner.event") events.push(row);
    if (row.kind === "planner.day") days.set(row.id, row.value);
    if (row.kind === "todo.task") tasks.add(row.id);
  }
  events.sort(
    (a, b) =>
      a.value.date.localeCompare(b.value.date) ||
      (a.value.start ?? "").localeCompare(b.value.start ?? "") ||
      a.value.created - b.value.created ||
      a.id.localeCompare(b.id),
  );
  // A task deleted on another device leaves no dangling link.
  return {
    events: events.map((e) =>
      e.value.task && !tasks.has(e.value.task) ? { ...e, value: { ...e.value, task: null } } : e,
    ),
    day: (date: string): DayPlan => {
      const plan = days.get(date);
      return plan ? { ...plan, top: plan.top.filter((id) => tasks.has(id)) } : blankDay(date);
    },
  };
}

/** Timed events on the same day whose times overlap `event`. */
export function overlaps(events: readonly EventRow[], event: EventRow) {
  const { date, start, end } = event.value;
  if (!start) return [];
  const from = toMinutes(start),
    to = end ? toMinutes(end) : from + 1;
  return events.filter((other) => {
    if (other.id === event.id || other.value.date !== date || !other.value.start) return false;
    const a = toMinutes(other.value.start),
      b = other.value.end ? toMinutes(other.value.end) : a + 1;
    return a < to && from < b;
  });
}

export type Entry =
  | { kind: "event"; key: string; time: string | null; end: string | null; title: string; row: EventRow; clash: boolean }
  | { kind: "reminder"; key: string; time: string | null; end: null; title: string; item: Item; done: boolean; overdue: boolean }
  | { kind: "task"; key: string; time: null; end: null; title: string; row: TaskRow; done: boolean; overdue: boolean }
  | { kind: "focus"; key: string; time: string; end: string; title: string; row: SessionRow };

const order: Record<Entry["kind"], number> = { event: 0, reminder: 1, focus: 2, task: 3 };

/**
 * Everything on one local date, read from the planner, Reminders, To-do and
 * Pomodoro. Today also carries reminders and tasks that are still overdue.
 */
export function agendaFor(
  rows: readonly Row[],
  date: string,
  today: string,
  now = new Date(),
  morning = "09:00",
  dayOf: (ms: number) => string = (ms) => dayKey(new Date(ms)),
) {
  const { events } = selectPlanner(rows);
  const entries: Entry[] = [];
  const onDay = events.filter((e) => e.value.date === date);
  for (const row of onDay)
    entries.push({
      kind: "event",
      key: "event/" + row.id,
      time: row.value.start,
      end: row.value.end,
      title: row.value.title,
      row,
      clash: overlaps(onDay, row).length > 0,
    });
  for (const item of itemsOn(selectReminders(rows), date, today, now, morning)) {
    const done = !!item.event?.completed;
    entries.push({
      kind: "reminder",
      key: "reminder/" + item.key,
      time: item.details.date === date ? item.details.time : null,
      end: null,
      title: item.details.title,
      item,
      done,
      overdue: !done && item.details.date < today,
    });
  }
  const groups = groupTasks(selectTodo(rows as Row[]).tasks, today);
  const tasks = [
    ...(date === today ? groups.overdue : []),
    ...[...groups.today, ...groups.upcoming, ...groups.overdue, ...groups.done].filter(
      (t) => t.value.due === date,
    ),
  ];
  const seen = new Set<string>();
  for (const row of tasks) {
    if (seen.has(row.id)) continue;
    seen.add(row.id);
    const done = row.value.completed !== null;
    entries.push({
      kind: "task",
      key: "task/" + row.id,
      time: null,
      end: null,
      title: row.value.title,
      row,
      done,
      overdue: !done && (row.value.due ?? date) < today,
    });
  }
  for (const row of selectPomodoro(rows).sessions) {
    if (dayOf(row.value.endAt) !== date) continue;
    const at = (ms: number) => {
      const d = new Date(ms);
      return fromMinutes(d.getHours() * 60 + d.getMinutes());
    };
    entries.push({
      kind: "focus",
      key: "focus/" + row.id,
      time: dayOf(row.value.startAt) === date ? at(row.value.startAt) : "00:00",
      end: at(row.value.endAt),
      title: row.value.taskTitle ?? "Focus round",
      row,
    });
  }
  const allDay = entries
    .filter((e) => e.time === null)
    .sort((a, b) => order[a.kind] - order[b.kind] || a.title.localeCompare(b.title));
  const timed = entries
    .filter((e) => e.time !== null)
    .sort(
      (a, b) =>
        (a.time ?? "").localeCompare(b.time ?? "") ||
        order[a.kind] - order[b.kind] ||
        a.title.localeCompare(b.title),
    );
  const planned = onDay.reduce((sum, e) => sum + duration(e.value), 0);
  return { allDay, timed, events: onDay, planned };
}

/** Dates in the visible grid that have events, reminders or open tasks. */
export function markedDays(rows: readonly Row[], start: string, count: number) {
  const end = shiftDay(start, count - 1);
  const marked = scheduledDays(selectReminders(rows), start, count, null);
  for (const e of selectPlanner(rows).events)
    if (e.value.date >= start && e.value.date <= end) marked.add(e.value.date);
  for (const t of selectTodo(rows as Row[]).tasks)
    if (t.value.completed === null && t.value.due && t.value.due >= start && t.value.due <= end)
      marked.add(t.value.due);
  return marked;
}

/** Timed events still to come today, soonest first. */
export function upcomingToday(rows: readonly Row[], today: string, now: Date) {
  const minute = now.getHours() * 60 + now.getMinutes();
  return selectPlanner(rows).events.filter(
    (e) =>
      e.value.date === today &&
      e.value.start !== null &&
      toMinutes(e.value.end ?? e.value.start) >= minute,
  );
}

/** Events planned on each of the last seven local dates, and in total. */
export function plannedWeek(rows: readonly Row[], today: string) {
  const start = shiftDay(today, -6);
  const days = Array.from({ length: 7 }, (_, i) => ({ date: shiftDay(start, i), count: 0, minutes: 0 }));
  const byDay = new Map(days.map((d) => [d.date, d]));
  const { events } = selectPlanner(rows);
  for (const e of events) {
    const bucket = byDay.get(e.value.date);
    if (!bucket) continue;
    bucket.count++;
    bucket.minutes += duration(e.value);
  }
  return { days, total: events.length };
}

export interface EventAlert {
  id: string;
  at: number;
  title: string;
  date: string;
  start: string;
  offset: number;
}
export const alertPrefix = "planner/";
/** Every event's alert, past ones included. */
export function eventAlerts(rows: readonly Row[]): EventAlert[] {
  const alerts: EventAlert[] = [];
  for (const e of selectPlanner(rows).events) {
    const { start, alert, date, title } = e.value;
    if (start === null || alert === null) continue;
    const at = new Date(date + "T" + start).getTime() - alert * 60_000;
    alerts.push({ id: alertPrefix + e.id + "/" + at, at, title, date, start, offset: alert });
  }
  return alerts;
}
/** The next event alerts after `now`, soonest first. */
export function plannedEventAlerts(rows: readonly Row[], now: number, limit = 20): EventAlert[] {
  return eventAlerts(rows)
    .filter((a) => a.at > now)
    .sort((a, b) => a.at - b.at || a.id.localeCompare(b.id))
    .slice(0, limit);
}

/** The first visible date and the number of dates in a week or month grid, weeks starting Monday. */
export function calendarGrid(selected: string, month: boolean) {
  const d = localDay(selected);
  const first = month ? dayKey(new Date(d.getFullYear(), d.getMonth(), 1)) : selected;
  const lead = (localDay(first).getDay() + 6) % 7;
  const start = shiftDay(first, -lead);
  const days = month
    ? Math.ceil((lead + new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()) / 7) * 7
    : 7;
  return { start, days };
}
/** The date `n` weeks or months away, landing on the first of the month in month view. */
export function pageFrom(selected: string, month: boolean, n: number) {
  const d = localDay(selected);
  return month ? dayKey(new Date(d.getFullYear(), d.getMonth() + n, 1)) : shiftDay(selected, n * 7);
}
