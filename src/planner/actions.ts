import { randomUUID } from "expo-crypto";
import type { Row } from "../hub/backup";
import { formatTime } from "../hub/format-time";
import { mutateRows, settings, useHub } from "../hub/storage";
import { quickAdd } from "../reminders/quick-add";
import {
  blankEvent,
  dayRow,
  defaultEnd,
  eventRow,
  formatDuration,
  eventAlerts,
  plannedEventAlerts,
  selectPlanner,
  type PlannerEvent,
} from "./model";
import { updateEventAlerts } from "./alerts";

function findEvent(rows: Row[], id: string) {
  const row = rows.find((r) => r.kind === "planner.event" && r.id === id && !r.deleted);
  return row?.kind === "planner.event" ? row : undefined;
}
function taskExists(rows: Row[], id: string) {
  return rows.some((r) => r.kind === "todo.task" && r.id === id && !r.deleted);
}

/** Saves an event. A new event gets a UUID; an existing one keeps its ID. */
export function saveEvent(event: PlannerEvent, id?: string) {
  const key = id ?? randomUUID();
  return mutateRows((rows) => {
    if (id && !findEvent(rows, id)) throw Error("This event was deleted.");
    const timed = event.start !== null;
    return [
      eventRow(key, {
        ...event,
        title: event.title.trim(),
        end: timed ? event.end : null,
        alert: timed ? event.alert : null,
        // A task deleted while the editor was open leaves no link behind.
        task: event.task && taskExists(rows, event.task) ? event.task : null,
      }),
    ];
  }).then(() => key);
}

/**
 * Adds an event from one line such as "Lunch with Sam tomorrow at 1 pm".
 * A time gives a one-hour block; without one the event lasts all day.
 * Returns the event's ID and date.
 */
export function quickAddEvent(raw: string, selected: string, today: string) {
  const parsed = quickAdd(raw, selected, today);
  const start = parsed.time ?? null;
  const event: PlannerEvent = {
    ...blankEvent(parsed.date ?? selected, Date.now()),
    title: (parsed.title ?? raw).trim(),
    start,
    end: start ? defaultEnd(start) : null,
  };
  return saveEvent(event).then((id) => ({ id, date: event.date }));
}

export function deleteEvent(id: string) {
  return mutateRows((rows) => {
    const event = findEvent(rows, id);
    return event ? [{ ...event, deleted: true }] : [];
  });
}

/** Brings back an event that was just deleted. */
export function restoreEvent(id: string) {
  return mutateRows((rows) =>
    rows.flatMap((r) => (r.kind === "planner.event" && r.id === id && r.deleted ? [{ ...r, deleted: false }] : [])),
  );
}

/** Adds or removes a To-do task among the day's top three. */
export function setPriority(date: string, task: string, on: boolean) {
  return mutateRows((rows) => {
    const plan = selectPlanner(rows).day(date);
    const has = plan.top.includes(task);
    if (on === has) return [];
    if (on && plan.top.length >= 3) throw Error("A day holds up to three priorities.");
    if (on && !taskExists(rows, task)) throw Error("This task was deleted.");
    return [dayRow({ ...plan, top: on ? [...plan.top, task] : plan.top.filter((t) => t !== task) })];
  });
}

export function saveDayNote(date: string, note: string) {
  return mutateRows((rows) => {
    const plan = selectPlanner(rows).day(date);
    return plan.note === note ? [] : [dayRow({ ...plan, note })];
  });
}

let queue = Promise.resolve();
/** Schedules the alerts for upcoming timed events. Safe to call repeatedly. */
export function reconcilePlannerAlerts() {
  const work = queue.then(async () => {
    const rows = useHub.getState().rows;
    const format = settings(rows).timeFormat;
    await updateEventAlerts(
      plannedEventAlerts(rows, Date.now()).map((a) => ({
        ...a,
        body:
          (a.offset === 0 ? "Starts now, at " : "Starts at ") +
          formatTime(a.start, format) +
          (a.offset === 0 ? "" : ", in " + formatDuration(a.offset)),
      })),
      new Set(eventAlerts(rows).map((a) => a.id)),
    );
  });
  queue = work.catch(() => {});
  return work;
}
