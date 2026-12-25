import { randomUUID } from "expo-crypto";
import type { Row } from "../hub/backup";
import { mutateRows } from "../hub/storage";
import { blankTask, inFilter, type ListFilter, type Task } from "./model";

function findTask(rows: Row[], id: string) {
  const row = rows.find((r) => r.kind === "todo.task" && r.id === id && !r.deleted);
  return row?.kind === "todo.task" ? row : undefined;
}

function listExists(rows: Row[], id: string) {
  return rows.some((r) => r.kind === "todo.list" && r.id === id && !r.deleted);
}

/** Creates a task from a title alone, as typed into the quick-add field. */
export function quickAddTask(title: string, list: string | null = null, due: string | null = null) {
  const id = randomUUID();
  return mutateRows((rows) => [
    {
      kind: "todo.task",
      id,
      updated: 0,
      deleted: false,
      value: {
        ...blankTask(Date.now(), due, list && listExists(rows, list) ? list : null),
        title: title.trim(),
      },
    },
  ]).then(() => id);
}

/** Saves a full task. A new task gets a UUID; an existing one keeps its ID. */
export function saveTask(task: Task, id?: string) {
  const key = id ?? randomUUID();
  return mutateRows((rows) => {
    const stored = id ? findTask(rows, id) : undefined;
    if (id && !stored) throw Error("This task was deleted.");
    return [
      {
        kind: "todo.task",
        id: key,
        updated: 0,
        deleted: false,
        value: {
          ...task,
          // The editor doesn't change completion, so keep a check made while it was open.
          completed: stored ? stored.value.completed : task.completed,
          // A list deleted while the editor was open sends the task to the inbox.
          list: task.list && listExists(rows, task.list) ? task.list : null,
          title: task.title.trim(),
          subtasks: task.subtasks
            .map((s) => ({ ...s, title: s.title.trim() }))
            .filter((s) => s.title),
        },
      },
    ];
  }).then(() => key);
}

export function toggleTask(id: string, now = Date.now()) {
  return mutateRows((rows) => {
    const task = findTask(rows, id);
    if (!task) return [];
    return [
      {
        ...task,
        value: { ...task.value, completed: task.value.completed === null ? now : null },
      },
    ];
  });
}

/** Reopens a task checked by mistake. Does nothing if it is already open. */
export function reopenTask(id: string) {
  return mutateRows((rows) => {
    const task = findTask(rows, id);
    return task && task.value.completed !== null
      ? [{ ...task, value: { ...task.value, completed: null } }]
      : [];
  });
}

export function toggleSubtask(id: string, subtask: string) {
  return mutateRows((rows) => {
    const task = findTask(rows, id);
    if (!task) return [];
    return [
      {
        ...task,
        value: {
          ...task.value,
          subtasks: task.value.subtasks.map((s) =>
            s.id === subtask ? { ...s, done: !s.done } : s,
          ),
        },
      },
    ];
  });
}

export function deleteTask(id: string) {
  return mutateRows((rows) => {
    const task = findTask(rows, id);
    return task ? [{ ...task, deleted: true }] : [];
  });
}

/** Brings back a task that was just deleted. */
export function restoreTask(id: string) {
  return mutateRows((rows) =>
    rows.flatMap((r) => (r.kind === "todo.task" && r.id === id && r.deleted ? [{ ...r, deleted: false }] : [])),
  );
}

/** Tombstones the completed tasks that the list filter shows. */
export function clearCompleted(filter: ListFilter) {
  return mutateRows((rows) =>
    rows.flatMap((r) =>
      r.kind === "todo.task" &&
      !r.deleted &&
      r.value.completed !== null &&
      inFilter(r.value, filter)
        ? [{ ...r, deleted: true }]
        : [],
    ),
  );
}

export function addList(name: string) {
  const id = randomUUID();
  return mutateRows((rows) => {
    const clean = name.trim();
    if (
      rows.some(
        (r) =>
          r.kind === "todo.list" &&
          !r.deleted &&
          r.value.name.toLowerCase() === clean.toLowerCase(),
      )
    )
      throw Error("A list named " + clean + " already exists.");
    return [{ kind: "todo.list", id, updated: 0, deleted: false, value: { name: clean } }];
  }).then(() => id);
}

/** Removes a list and moves its tasks to the inbox in the same write. */
export function deleteList(id: string) {
  return mutateRows((rows) => {
    const list = rows.find((r) => r.kind === "todo.list" && r.id === id && !r.deleted);
    if (!list) return [];
    return [
      { ...list, deleted: true },
      ...rows.flatMap((r) =>
        r.kind === "todo.task" && !r.deleted && r.value.list === id
          ? [{ ...r, value: { ...r.value, list: null } }]
          : [],
      ),
    ];
  });
}
