import { z } from "zod";
import type { Row } from "../hub/backup";
import { dateSchema, shiftDay } from "../reminders/model";

export const priorities = ["none", "low", "medium", "high"] as const;
export type Priority = (typeof priorities)[number];

const subtaskSchema = z.object({
  id: z.string().min(1),
  title: z.string().trim().min(1).max(200),
  done: z.boolean(),
});
export const taskSchema = z.object({
  title: z.string().trim().min(1).max(200),
  note: z.string().max(2000),
  due: dateSchema.nullable(),
  priority: z.enum(priorities),
  list: z.string().min(1).nullable(),
  subtasks: z
    .array(subtaskSchema)
    .max(50)
    .refine((items) => new Set(items.map((s) => s.id)).size === items.length),
  created: z.number().int().nonnegative(),
  completed: z.number().int().nonnegative().nullable(),
});
export type Task = z.infer<typeof taskSchema>;
export type Subtask = z.infer<typeof subtaskSchema>;

const base = {
  id: z.string().min(1),
  updated: z.number().int().nonnegative(),
  deleted: z.boolean(),
};
export const todoRecords = [
  z.object({ ...base, kind: z.literal("todo.task"), value: taskSchema }),
  z.object({
    ...base,
    kind: z.literal("todo.list"),
    value: z.object({ name: z.string().trim().min(1).max(60) }),
  }),
] as const;

export const todoTables = {
  "todo.task": "todo_tasks",
  "todo.list": "todo_lists",
} as const;
export const todoMigration = Object.values(todoTables)
  .map(
    (table) =>
      `CREATE TABLE IF NOT EXISTS ${table} (id TEXT PRIMARY KEY, updated INTEGER NOT NULL, body TEXT NOT NULL);`,
  )
  .join("");

export type TaskRow = Extract<Row, { kind: "todo.task" }>;
export type ListRow = Extract<Row, { kind: "todo.list" }>;
export type Group = "overdue" | "today" | "upcoming" | "someday" | "done";
export const groupTitles: Record<Group, string> = {
  overdue: "Overdue",
  today: "Today",
  upcoming: "Upcoming",
  someday: "Someday",
  done: "Completed",
};

export const priorityLabels: Record<Priority, string> = {
  none: "No priority",
  low: "Low",
  medium: "Medium",
  high: "High",
};

const rank: Record<Priority, number> = { high: 0, medium: 1, low: 2, none: 3 };

export function blankTask(now: number, due: string | null = null, list: string | null = null): Task {
  return {
    title: "",
    note: "",
    due,
    priority: "none",
    list,
    subtasks: [],
    created: now,
    completed: null,
  };
}

export function selectTodo(rows: Row[]) {
  const tasks: TaskRow[] = [];
  const lists: ListRow[] = [];
  for (const row of rows) {
    if (row.deleted) continue;
    if (row.kind === "todo.task") tasks.push(row);
    if (row.kind === "todo.list") lists.push(row);
  }
  lists.sort(
    (a, b) => a.value.name.localeCompare(b.value.name) || a.id.localeCompare(b.id),
  );
  const known = new Set(lists.map((l) => l.id));
  // A task whose list was removed on another device falls back to the inbox.
  return {
    tasks: tasks.map((t) =>
      t.value.list && !known.has(t.value.list)
        ? { ...t, value: { ...t.value, list: null } }
        : t,
    ),
    lists,
  };
}

export function groupOf(task: Task, today: string): Group {
  if (task.completed !== null) return "done";
  if (!task.due) return "someday";
  if (task.due < today) return "overdue";
  if (task.due === today) return "today";
  return "upcoming";
}

function compareOpen(a: TaskRow, b: TaskRow) {
  return (
    (a.value.due ?? "9999").localeCompare(b.value.due ?? "9999") ||
    rank[a.value.priority] - rank[b.value.priority] ||
    a.value.created - b.value.created ||
    a.id.localeCompare(b.id)
  );
}

/** "all", "inbox" (tasks without a list) or a list ID. */
export type ListFilter = string;
export function inFilter(task: Task, filter: ListFilter) {
  return filter === "all" || (filter === "inbox" ? task.list === null : task.list === filter);
}

/** Tasks for one list filter, grouped and ordered. */
export function groupTasks(tasks: TaskRow[], today: string, filter: ListFilter = "all") {
  const groups: Record<Group, TaskRow[]> = {
    overdue: [],
    today: [],
    upcoming: [],
    someday: [],
    done: [],
  };
  for (const task of tasks)
    if (inFilter(task.value, filter))
      groups[groupOf(task.value, today)].push(task);
  for (const key of ["overdue", "today", "upcoming", "someday"] as const)
    groups[key].sort(compareOpen);
  groups.done.sort(
    (a, b) => (b.value.completed ?? 0) - (a.value.completed ?? 0) || a.id.localeCompare(b.id),
  );
  return groups;
}

/** Open tasks due today or earlier, for Home. */
export function dueNow(tasks: TaskRow[], today: string) {
  const groups = groupTasks(tasks, today);
  return [...groups.overdue, ...groups.today];
}

export function completionWeek(tasks: TaskRow[], today: string, dayOf: (ms: number) => string) {
  const start = shiftDay(today, -6);
  const days = Array.from({ length: 7 }, (_, i) => ({ date: shiftDay(start, i), count: 0 }));
  const byDay = new Map(days.map((d) => [d.date, d]));
  let total = 0;
  for (const task of tasks) {
    if (task.value.completed === null) continue;
    total++;
    const bucket = byDay.get(dayOf(task.value.completed));
    if (bucket) bucket.count++;
  }
  return { days, total };
}

export function subtaskProgress(task: Task) {
  return {
    done: task.subtasks.filter((s) => s.done).length,
    total: task.subtasks.length,
  };
}
