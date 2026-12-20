import test from "node:test";
import assert from "node:assert/strict";
import { backupSchema, encodeBackup, recordSchema, type Row } from "../src/hub/backup";
import {
  blankTask,
  completionWeek,
  dueNow,
  groupTasks,
  selectTodo,
  subtaskProgress,
  type Task,
  type TaskRow,
} from "../src/todo/model";

function task(id: string, patch: Partial<Task> = {}, deleted = false): TaskRow {
  return {
    kind: "todo.task",
    id,
    updated: 1,
    deleted,
    value: { ...blankTask(Number(id.replace(/\D/g, "")) || 1), title: "Task " + id, ...patch },
  };
}
const list = (id: string, name: string): Row => ({
  kind: "todo.list",
  id,
  updated: 1,
  deleted: false,
  value: { name },
});

test("tasks group by local due date, ordered by date, priority and creation", () => {
  const today = "2024-03-01";
  const rows = [
    task("1", { due: "2024-02-29" }),
    task("2", { due: today, priority: "low", created: 2 }),
    task("3", { due: today, priority: "high", created: 3 }),
    task("4", { due: "2024-03-05" }),
    task("5"),
    task("6", { due: today, completed: 10 }),
    task("7", { completed: 20 }),
    task("8", { due: today }, true),
  ];
  const g = groupTasks(selectTodo(rows).tasks, today);
  assert.deepEqual(g.overdue.map((t) => t.id), ["1"]);
  assert.deepEqual(g.today.map((t) => t.id), ["3", "2"]);
  assert.deepEqual(g.upcoming.map((t) => t.id), ["4"]);
  assert.deepEqual(g.someday.map((t) => t.id), ["5"]);
  assert.deepEqual(g.done.map((t) => t.id), ["7", "6"]);
  assert.deepEqual(dueNow(selectTodo(rows).tasks, today).map((t) => t.id), ["1", "3", "2"]);
});

test("list filters separate inbox and lists, and orphaned tasks fall back to the inbox", () => {
  const rows = [
    list("work", "Work"),
    { ...list("gone", "Gone"), deleted: true },
    task("1", { list: "work" }),
    task("2"),
    task("3", { list: "gone" }),
  ];
  const { tasks, lists } = selectTodo(rows);
  assert.deepEqual(lists.map((l) => l.id), ["work"]);
  assert.deepEqual(groupTasks(tasks, "2024-01-01", "work").someday.map((t) => t.id), ["1"]);
  assert.deepEqual(groupTasks(tasks, "2024-01-01", "inbox").someday.map((t) => t.id), ["2", "3"]);
  assert.equal(groupTasks(tasks, "2024-01-01").someday.length, 3);
});

test("weekly completions count seven local dates and the overall total", () => {
  const day = (ms: number) => "2024-03-0" + ms;
  const rows = [task("1", { completed: 1 }), task("2", { completed: 7 }), task("3", { completed: 7 }), task("4")];
  const week = completionWeek(selectTodo(rows).tasks, "2024-03-07", day);
  assert.deepEqual(week.days.map((d) => d.date), [
    "2024-03-01", "2024-03-02", "2024-03-03", "2024-03-04", "2024-03-05", "2024-03-06", "2024-03-07",
  ]);
  assert.deepEqual(week.days.map((d) => d.count), [1, 0, 0, 0, 0, 0, 2]);
  assert.equal(week.total, 3);
});

test("task records validate titles, dates and steps", () => {
  assert.equal(recordSchema.safeParse(task("1")).success, true);
  assert.equal(recordSchema.safeParse(task("1", { title: "  " })).success, false);
  assert.equal(recordSchema.safeParse(task("1", { due: "2023-02-29" })).success, false);
  const step = { id: "s", title: "Step", done: true };
  assert.equal(recordSchema.safeParse(task("1", { subtasks: [step, step] })).success, false);
  assert.deepEqual(subtaskProgress(task("1", { subtasks: [step, { ...step, id: "t", done: false }] }).value), {
    done: 1,
    total: 2,
  });
});

test("backups with to-dos use version 9 and older versions reject them", () => {
  const encoded = JSON.parse(encodeBackup([task("1", { due: "2024-02-29" }), list("work", "Work")]));
  assert.equal(encoded.version, 9);
  assert.equal(backupSchema.safeParse(encoded).success, true);
  assert.equal(backupSchema.safeParse({ ...encoded, version: 8 }).success, false);
  assert.equal(JSON.parse(encodeBackup([])).version, 3);
});
