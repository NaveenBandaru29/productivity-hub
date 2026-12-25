import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { router, useLocalSearchParams } from "expo-router";
import { encodeBackup } from "../src/hub/backup";
import { initialize, restore, useHub } from "../src/hub/storage";
import { usePopupStore } from "../src/hub/popup-store";
import { dayKey } from "../src/reminders/model";
import { selectTodo } from "../src/todo/model";
import { TodoInsights, TodoScreen, TodoWidget } from "../src/todo/screen";
import { TaskEditor } from "../src/todo/editor";
import { addList, deleteList, deleteTask, quickAddTask, toggleTask } from "../src/todo/actions";
import Apps from "../app/(tabs)/apps";

jest.mock("expo-sqlite", () => {
  const db = new (
    process.getBuiltinModule("node:sqlite") as typeof import("node:sqlite")
  ).DatabaseSync(":memory:");
  const tx = {
    getFirstAsync: async (sql: string, ...args: string[]) => db.prepare(sql).get(...args),
    runAsync: async (sql: string, ...args: string[]) => db.prepare(sql).run(...args),
  };
  return {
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
  getPresentedNotificationsAsync: jest.fn(async () => []),
  dismissNotificationAsync: jest.fn(),
  SchedulableTriggerInputTypes: { DATE: "date", DAILY: "daily" },
  AndroidImportance: { HIGH: 4 },
}));
jest.mock("expo-router", () => ({
  usePreventRemove: jest.fn(() => () => {}),
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: jest.fn(() => ({})),
}));
jest.mock("expo-crypto", () => ({
  randomUUID: () => require("node:crypto").randomUUID(),
}));
jest.mock("@react-native-community/datetimepicker", () => () => null);

const todo = () => selectTodo(useHub.getState().rows);
const press = (name: string | RegExp) => fireEvent.press(screen.getByRole("button", { name }));
async function confirmPopup(title: string) {
  const popup = usePopupStore.getState().current;
  expect(popup?.title).toBe(title);
  await act(async () => {
    await popup?.onConfirm?.();
    usePopupStore.getState().complete(true);
  });
}

beforeAll(initialize);
beforeEach(() => jest.mocked(useLocalSearchParams).mockReturnValue({}));

test("To-do launches from Apps and quick-adds, completes and clears tasks", async () => {
  await render(<Apps />);
  await press("To-do");
  expect(router.push).toHaveBeenCalledWith("/todo");
  await screen.unmount();

  await render(<TodoScreen />);
  expect(screen.getByText("Nothing to do")).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText("New task"), "  Buy milk ");
  await press("Add");
  expect(await screen.findByText("Buy milk")).toBeTruthy();
  expect(screen.getByText("Someday · 1")).toBeTruthy();
  expect(screen.getByLabelText("New task").props.value).toBe("");

  await fireEvent.press(screen.getByRole("checkbox", { name: "Buy milk" }));
  expect(await screen.findByText("All caught up.")).toBeTruthy();
  expect(todo().tasks[0].value.completed).not.toBeNull();
  await press("Show completed · 1");
  expect(screen.getByRole("checkbox", { name: "Buy milk", checked: true })).toBeTruthy();

  await press("Clear completed");
  await confirmPopup("Clear completed tasks?");
  expect(await screen.findByText("Nothing to do")).toBeTruthy();
  expect(todo().tasks).toHaveLength(0);
  expect(useHub.getState().rows.some((r) => r.kind === "todo.task" && r.deleted)).toBe(true);
});

test("the editor saves dates, priority, lists and steps, then edits and deletes", async () => {
  const today = dayKey(new Date());
  await render(<TodoScreen />);
  await press("Manage lists");
  expect(screen.getByRole("button", { name: "Close lists" })).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText("New list name"), "Work");
  await press("Add list");
  expect(await screen.findByRole("button", { name: "Work" })).toBeTruthy();
  const work = todo().lists[0].id;
  await press("Work");
  await press("Add task");
  expect(router.push).toHaveBeenLastCalledWith({ pathname: "/task", params: { list: work } });
  await screen.unmount();

  jest.mocked(useLocalSearchParams).mockReturnValue({ list: work });
  await render(<TaskEditor />);
  expect(screen.getByRole("button", { name: "Add task", disabled: true })).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText("Title"), "Write report");
  await press("Today");
  await press("Priority: High");
  await fireEvent.changeText(screen.getByLabelText("New step"), "Outline");
  await press("Add step");
  await fireEvent.changeText(screen.getByLabelText("New step"), "Draft");
  await press("Add step");
  await fireEvent.press(screen.getByRole("checkbox", { name: "Outline" }));
  await press("Add task");
  await screen.findByRole("button", { name: "Add task", disabled: false });
  expect(router.back).toHaveBeenCalled();
  const saved = todo().tasks[0];
  expect(saved.value).toMatchObject({
    title: "Write report",
    due: today,
    priority: "high",
    list: work,
    subtasks: [
      { title: "Outline", done: true },
      { title: "Draft", done: false },
    ],
  });
  await screen.unmount();

  await render(<TodoWidget />);
  expect(screen.getByText("Write report")).toBeTruthy();
  expect(screen.getByText("1/2")).toBeTruthy();
  expect(screen.getByText("1 open")).toBeTruthy();
  await screen.unmount();

  jest.mocked(useLocalSearchParams).mockReturnValue({ id: saved.id });
  await render(<TaskEditor />);
  await fireEvent.changeText(screen.getByLabelText("Title"), "Write final report");
  await press("No date");
  await press("Inbox");
  await press("Save task");
  await screen.findByRole("button", { name: "Save task", disabled: false });
  expect(todo().tasks[0].value).toMatchObject({ title: "Write final report", due: null, list: null });
  expect(todo().tasks).toHaveLength(1);
  await press("Delete task");
  expect(todo().tasks).toHaveLength(0);
  await screen.unmount();
  await render(<TaskEditor />);
  expect(screen.getByText("Task unavailable")).toBeTruthy();
  await screen.unmount();

  jest.mocked(useLocalSearchParams).mockReturnValue({});
  await render(<TodoScreen />);
  await press("Manage lists");
  await press("Delete list Work");
  await confirmPopup("Delete this list?");
  expect(todo().lists).toHaveLength(0);
  await screen.unmount();
});

test("deleting a list moves its tasks to the inbox in one write", async () => {
  const list = await addList("Errands");
  const id = await quickAddTask("Post parcel", list);
  await deleteList(list);
  expect(todo().tasks.find((t) => t.id === id)?.value.list).toBeNull();
  await expect(addList("Home").then(() => addList(" home "))).rejects.toThrow("already exists");
});

test("tasks survive restart and repeated restore keeps tombstones and newer edits", async () => {
  const keep = await quickAddTask("Renew passport");
  const gone = await quickAddTask("Call bank");
  const snapshot = encodeBackup(useHub.getState().rows);
  expect(JSON.parse(snapshot).version).toBe(9);
  await deleteTask(gone);
  await toggleTask(keep);
  useHub.setState({ rows: [] });
  await initialize();
  await restore(snapshot);
  await restore(snapshot);
  const tasks = todo().tasks;
  expect(tasks.find((t) => t.id === gone)).toBeUndefined();
  expect(tasks.find((t) => t.id === keep)?.value.completed).not.toBeNull();

  await render(<TodoInsights />);
  expect(screen.getByText("Task completions")).toBeTruthy();
  expect(screen.getAllByLabelText(/, [0-9]+ tasks? completed$/)).toHaveLength(7);
  await press("Open To-do");
  expect(router.push).toHaveBeenLastCalledWith("/todo");
});
