import React from "react";
import { Alert } from "react-native";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import * as SQLite from "expo-sqlite";
import { router, useLocalSearchParams } from "expo-router";
import { encodeBackup, type Row } from "../src/hub/backup";
import { initialize, restore, setSetting, settings, useHub, write } from "../src/hub/storage";
import { usePopupStore } from "../src/hub/popup-store";
import { DashboardSettings } from "../src/hub/settings-dashboard";
import { dayKey, shiftDay } from "../src/reminders/model";
import { formatDate } from "../src/hub/format-date";
import {
  addList,
  clearCompleted,
  deleteList,
  deleteTask,
  quickAddTask,
  saveTask,
  toggleSubtask,
  toggleTask,
} from "../src/todo/actions";
import { TaskEditor } from "../src/todo/editor";
import { selectTodo } from "../src/todo/model";
import { TodoScreen } from "../src/todo/screen";
import Home from "../app/(tabs)/index";

jest.mock("expo-sqlite", () => {
  const db = new (
    process.getBuiltinModule("node:sqlite") as typeof import("node:sqlite")
  ).DatabaseSync(":memory:");
  const tx = {
    getFirstAsync: async (sql: string, ...args: string[]) => db.prepare(sql).get(...args),
    runAsync: async (sql: string, ...args: string[]) => db.prepare(sql).run(...args),
  };
  return {
    __db: db,
    openDatabaseAsync: async () => ({
      execAsync: async (sql: string) => db.exec(sql),
      getAllAsync: async (sql: string) => db.prepare(sql).all(),
      withExclusiveTransactionAsync: async (fn: (t: typeof tx) => Promise<void>) => {
        db.exec("BEGIN");
        try {
          await fn(tx);
          db.exec("COMMIT");
        } catch (e) {
          db.exec("ROLLBACK");
          throw e;
        }
      },
    }),
  };
});
jest.mock("expo-sqlite/kv-store", () => ({
  __esModule: true,
  default: { getItemAsync: async () => null, setItemAsync: async () => {} },
}));
jest.mock("expo-notifications", () => ({
  setNotificationHandler: jest.fn(),
  getPermissionsAsync: jest.fn(),
  getAllScheduledNotificationsAsync: jest.fn(async () => []),
  scheduleNotificationAsync: jest.fn(),
  cancelScheduledNotificationAsync: jest.fn(),
  SchedulableTriggerInputTypes: { DATE: "date", DAILY: "daily" },
  AndroidImportance: { HIGH: 4 },
}));
jest.mock("expo-router", () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: jest.fn(() => ({})),
}));
jest.mock("expo-crypto", () => ({
  randomUUID: () => require("node:crypto").randomUUID(),
}));
jest.mock("@react-native-community/datetimepicker", () => (props: object) =>
  require("react").createElement(require("react-native").View, { ...props, testID: "date-spinner" }),
);

const db = (SQLite as unknown as { __db: import("node:sqlite").DatabaseSync }).__db;
const todo = () => selectTodo(useHub.getState().rows);
const task = (id: string) => todo().tasks.find((t) => t.id === id);
const press = (name: string | RegExp) => fireEvent.press(screen.getByRole("button", { name }));
async function reload() {
  useHub.setState({ rows: [] });
  await initialize();
}
async function confirmPopup(title: string) {
  const popup = usePopupStore.getState().current;
  expect(popup?.title).toBe(title);
  await act(async () => {
    await popup?.onConfirm?.();
    usePopupStore.getState().complete(true);
  });
}
/** Wipes every table, like installing on a new device. */
function wipe() {
  const tables = db
    .prepare("SELECT name FROM sqlite_master WHERE type='table'")
    .all() as { name: string }[];
  for (const { name } of tables) db.exec("DELETE FROM " + name);
}

// A database written by the release before To-do: no to-do tables yet.
const drink: Row = {
  kind: "water.drink",
  id: "old-drink",
  updated: 5,
  deleted: false,
  value: { day: "2026-01-02", time: "08:00", loggedAt: 1, ml: 300 },
};
beforeAll(async () => {
  db.exec(
    "CREATE TABLE hub_settings (id TEXT PRIMARY KEY, updated INTEGER NOT NULL, body TEXT NOT NULL);" +
      "CREATE TABLE water_drinks (id TEXT PRIMARY KEY, updated INTEGER NOT NULL, body TEXT NOT NULL);",
  );
  db.prepare("INSERT INTO water_drinks VALUES (?,?,?)").run(drink.id, drink.updated, JSON.stringify(drink));
  await initialize();
});
beforeEach(() => jest.mocked(useLocalSearchParams).mockReturnValue({}));

test("an existing database gains the to-do tables and keeps its data", async () => {
  const tables = (db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as { name: string }[]).map(
    (t) => t.name,
  );
  expect(tables).toEqual(expect.arrayContaining(["todo_tasks", "todo_lists", "water_drinks"]));
  expect(useHub.getState().rows).toContainEqual(drink);
  const id = await quickAddTask("After upgrade");
  await reload();
  expect(task(id)?.value.title).toBe("After upgrade");
  expect(useHub.getState().rows).toContainEqual(drink);
});

test("edge cases: deleted tasks, stale lists, limits and filtered clearing", async () => {
  const gone = await quickAddTask("Gone");
  await deleteTask(gone);
  await toggleTask(gone);
  await toggleSubtask(gone, "x");
  await deleteTask(gone);
  const tomb = useHub.getState().rows.find((r) => r.id === gone);
  expect(tomb?.deleted).toBe(true);
  await expect(saveTask({ ...tomb!.value, title: "Back" } as never, gone)).rejects.toThrow("deleted");

  // Writing to a list that no longer exists falls back to the inbox.
  const list = await addList("Temporary");
  await deleteList(list);
  expect(task(await quickAddTask("Quick", list))?.value.list).toBeNull();

  // Long or empty input is rejected by the schema, not stored.
  await expect(quickAddTask("x".repeat(201))).rejects.toThrow();
  await expect(quickAddTask("   ")).rejects.toThrow();
  const steps = Array.from({ length: 51 }, (_, i) => ({ id: "s" + i, title: "Step", done: false }));
  const base = task(await quickAddTask("Steps"))!;
  await expect(saveTask({ ...base.value, subtasks: steps }, base.id)).rejects.toThrow();
  await saveTask({ ...base.value, subtasks: [...steps.slice(0, 49), { id: "blank", title: "  ", done: false }] }, base.id);
  expect(task(base.id)?.value.subtasks).toHaveLength(49);
  await toggleSubtask(base.id, "s3");
  expect(task(base.id)?.value.subtasks[3].done).toBe(true);

  // Clearing completed tasks in one list leaves other lists alone.
  const work = await addList("Work");
  const a = await quickAddTask("Work done", work);
  const b = await quickAddTask("Inbox done");
  await toggleTask(a);
  await toggleTask(b);
  await clearCompleted(work);
  expect(task(a)).toBeUndefined();
  expect(task(b)?.value.completed).not.toBeNull();
  await clearCompleted("inbox");
  expect(task(b)).toBeUndefined();
});

test("the editor keeps a completion made elsewhere and handles stale params", async () => {
  const work = await addList("Editor list");
  const id = await quickAddTask("Edit me", work);
  jest.mocked(useLocalSearchParams).mockReturnValue({ id });
  await render(<TaskEditor />);
  await fireEvent.changeText(screen.getByLabelText("Title"), "Edited");
  await act(() => toggleTask(id));
  await act(() => deleteList(work));
  await press("Save task");
  await screen.findByRole("button", { name: "Save task", disabled: false });
  expect(task(id)?.value).toMatchObject({ title: "Edited", list: null });
  expect(task(id)?.value.completed).not.toBeNull();
  await press("Delete task");
  await confirmPopup("Delete this task?");
  expect(screen.queryByText("Task unavailable")).toBeNull();
  await screen.unmount();

  jest.mocked(useLocalSearchParams).mockReturnValue({ list: "missing", due: "2026-02-30" });
  await render(<TaskEditor />);
  expect(screen.getByRole("button", { name: "No date", selected: true })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Inbox", selected: true })).toBeTruthy();
  await press("Pick date");
  expect(screen.getByRole("button", { name: "No date", selected: true })).toBeTruthy();
  const selected = new Date();
  selected.setDate(selected.getDate() + 8);
  await fireEvent(screen.getByTestId("date-spinner"), "valueChange", {}, selected);
  if (screen.queryByRole("button", { name: "Done" })) await press("Done");
  expect(screen.getByRole("button", { name: formatDate(selected), selected: true })).toBeTruthy();
  for (let i = 0; i < 50; i++) {
    await fireEvent.changeText(screen.getByLabelText("New step"), "Step " + i);
    await fireEvent(screen.getByLabelText("New step"), "submitEditing");
  }
  expect(screen.queryByLabelText("New step")).toBeNull();
  expect(screen.getByText("Steps · 0/50")).toBeTruthy();
  await screen.unmount();
}, 30000);

test("export to a new device, stale restores, newer backups and ties", async () => {
  const keep = await quickAddTask("Keep");
  const removed = await quickAddTask("Removed");
  const list = await addList("Backup list");
  const listed = await quickAddTask("Listed", list);
  await deleteTask(removed);
  await toggleTask(keep);
  const before = useHub.getState().rows.filter((r) => r.kind.startsWith("todo."));
  const snapshot = encodeBackup(useHub.getState().rows);
  expect(JSON.parse(snapshot).version).toBe(9);

  // A new device restores everything, tombstones and timestamps included.
  wipe();
  await reload();
  expect(todo().tasks).toHaveLength(0);
  await restore(snapshot);
  await restore(snapshot);
  const after = useHub.getState().rows.filter((r) => r.kind.startsWith("todo."));
  const byKey = (rows: Row[]) => [...rows].sort((x, y) => (x.kind + x.id).localeCompare(y.kind + y.id));
  expect(byKey(after)).toEqual(byKey(before));
  await reload();
  expect(task(removed)).toBeUndefined();
  expect(task(listed)?.value.list).toBe(list);

  // A local edit made after the backup survives restoring it.
  const current = task(keep)!;
  await saveTask({ ...current.value, title: "Renamed locally" }, keep);
  await restore(snapshot);
  expect(task(keep)?.value.title).toBe("Renamed locally");

  // A newer backup row wins; an equal timestamp keeps the local copy.
  const parsed = JSON.parse(snapshot);
  const local = useHub.getState().rows.find((r) => r.id === keep)!;
  const row = parsed.records.find((r: Row) => r.id === keep);
  row.value.title = "From backup";
  row.updated = local.updated;
  await restore(JSON.stringify(parsed));
  expect(task(keep)?.value.title).toBe("Renamed locally");
  row.updated = local.updated + 1;
  await restore(JSON.stringify(parsed));
  expect(task(keep)?.value.title).toBe("From backup");

  // A task restored into a list that was deleted here shows in the inbox.
  await deleteList(list);
  const orphan = parsed.records.find((r: Row) => r.id === listed);
  orphan.updated = Date.now() + 60000;
  await restore(JSON.stringify(parsed));
  expect(task(listed)?.value.list).toBeNull();

  // Backups from before To-do still import into a database that has tasks.
  const count = todo().tasks.length;
  await restore(encodeBackup([{ ...drink, id: "older-backup-drink" }]));
  expect(todo().tasks).toHaveLength(count);
  expect(useHub.getState().rows.some((r) => r.id === "older-backup-drink")).toBe(true);
});

test("Home shows the To-do widget once added, in light and dark mode", async () => {
  const initial = settings(useHub.getState().rows).dashboard;
  const today = dayKey(new Date());
  const due = await quickAddTask("Due today", null, today);
  await quickAddTask("Overdue", null, shiftDay(today, -2));
  await quickAddTask("Later", null, shiftDay(today, 3));
  function Dashboard() {
    const { dashboard } = settings(useHub((state) => state.rows));
    return <DashboardSettings dashboard={dashboard} />;
  }
  try {
    await render(<Dashboard />, { wrapper: GestureHandlerRootView });
    await press("Add Tasks due today");
    await screen.findByLabelText("Tasks due today actions");
    await screen.unmount();
    for (const mode of ["light", "dark"] as const) {
      await setSetting({ key: "appearance", mode, accent: "#1D4E89" });
      await render(<Home />);
      expect(screen.getByText("Tasks due today")).toBeTruthy();
      expect(screen.getByText("Due today")).toBeTruthy();
      expect(screen.getByText("Overdue · " + formatDate(shiftDay(today, -2)))).toBeTruthy();
      expect(screen.queryByText("Later")).toBeNull();
      await screen.unmount();
    }
    await render(<Home />);
    await fireEvent.press(screen.getByRole("checkbox", { name: "Due today" }));
    expect(task(due)?.value.completed).not.toBeNull();
    expect(await screen.findByText("1 open")).toBeTruthy();
    await press("See all tasks");
    expect(router.push).toHaveBeenLastCalledWith("/todo");
    await screen.unmount();
  } finally {
    await setSetting(initial);
    await setSetting({ key: "appearance", mode: "system", accent: "#1D4E89" });
  }
});

test("a long title and list name render and the list filter survives list deletion", async () => {
  const long = "A very long task title ".repeat(8).trim();
  const list = await addList("A list with a rather long name");
  await quickAddTask(long, list);
  await render(<TodoScreen />);
  expect(screen.getByText(long)).toBeTruthy();
  await press("A list with a rather long name");
  expect(screen.getByRole("button", { name: "A list with a rather long name", selected: true })).toBeTruthy();
  await act(() => deleteList(list));
  expect(await screen.findByRole("button", { name: "All", selected: true })).toBeTruthy();
  expect(screen.getByText(long)).toBeTruthy();
  await screen.unmount();
  await write([]);
});

test("quick add clears at once, so a second title typed during the save stays separate", async () => {
  await render(<TodoScreen />);
  const field = () => screen.getByLabelText("New task");
  // Hold the first save open, as a slow device would.
  const actions = jest.requireActual<typeof import("../src/todo/actions")>("../src/todo/actions");
  let release = () => {};
  const slow = jest.spyOn(actions, "quickAddTask").mockImplementationOnce(
    (...args) =>
      new Promise<void>((resolve) => {
        release = resolve;
      }).then(() => {
        slow.mockRestore();
        return actions.quickAddTask(...args);
      }),
  );
  await fireEvent.changeText(field(), "First fast task");
  await fireEvent(field(), "submitEditing");
  expect(field().props.value).toBe("");
  await fireEvent.changeText(field(), "Second fast task");
  await act(async () => release());
  await fireEvent(field(), "submitEditing");
  expect(await screen.findByText("Second fast task")).toBeTruthy();
  expect(screen.getByText("First fast task")).toBeTruthy();
  expect(screen.queryByText(/First fast taskSecond/)).toBeNull();

  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  await press("Manage lists");
  await fireEvent.changeText(screen.getByLabelText("New list name"), "Dup");
  await press("Add list");
  await fireEvent.changeText(screen.getByLabelText("New list name"), "dup");
  await act(async () => {
    fireEvent(screen.getByLabelText("New list name"), "submitEditing");
  });
  await waitFor(() =>
    expect(alert).toHaveBeenCalledWith("Something needs attention", expect.stringMatching("already exists")),
  );
  expect(screen.getByLabelText("New list name").props.value).toBe("dup");
  alert.mockRestore();
  await screen.unmount();
});
