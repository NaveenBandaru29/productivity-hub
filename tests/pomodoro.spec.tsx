import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import * as Notifications from "expo-notifications";
import { router } from "expo-router";
import { encodeBackup } from "../src/hub/backup";
import { handleResponse } from "../src/hub/module-notifications";
import { initialize, onDataChange, restore, useHub } from "../src/hub/storage";
import { usePopupStore } from "../src/hub/popup-store";
import { selectPomodoro } from "../src/pomodoro/model";
import { reconcilePomodoro, resetPomodoro, savePomodoroSettings } from "../src/pomodoro/actions";
import { PomodoroInsights, PomodoroScreen, PomodoroWidget } from "../src/pomodoro/screen";
import { quickAddTask } from "../src/todo/actions";
import { selectTodo } from "../src/todo/model";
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
  getPermissionsAsync: jest.fn(async () => ({ granted: true, canAskAgain: true })),
  requestPermissionsAsync: jest.fn(),
  setNotificationChannelAsync: jest.fn(),
  getAllScheduledNotificationsAsync: jest.fn(async () => []),
  scheduleNotificationAsync: jest.fn(),
  cancelScheduledNotificationAsync: jest.fn(),
  getPresentedNotificationsAsync: jest.fn(async () => []),
  dismissNotificationAsync: jest.fn(),
  SchedulableTriggerInputTypes: { DATE: "date", DAILY: "daily" },
  AndroidImportance: { HIGH: 4, DEFAULT: 3 },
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

const min = 60_000;
const noon = new Date();
noon.setHours(12, 0, 0, 0);
const state = () => selectPomodoro(useHub.getState().rows);
const press = (name: string | RegExp) => fireEvent.press(screen.getByRole("button", { name }));
/** Moves the clock and lets the app settle the phase that ended. */
async function advance(ms: number) {
  jest.setSystemTime(Date.now() + ms);
  await act(async () => {
    await reconcilePomodoro();
  });
}

beforeAll(async () => {
  // Fake only the clock so storage promises and the screen tick still run.
  jest.useFakeTimers({
    now: noon,
    doNotFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "setImmediate", "nextTick", "queueMicrotask"],
  });
  await initialize();
  // As in the app layout, each saved change reconciles the module's alerts.
  onDataChange(() => void reconcilePomodoro());
});
afterAll(async () => {
  await resetPomodoro();
  await reconcilePomodoro();
  jest.useRealTimers();
});

test("Pomodoro opens from Apps and runs a focus round into an automatic break", async () => {
  await render(<Apps />);
  await press("Pomodoro");
  expect(router.push).toHaveBeenCalledWith("/pomodoro");
  await screen.unmount();

  await render(<PomodoroScreen />);
  expect(screen.getByText("0 of 8 rounds today")).toBeTruthy();
  expect(screen.getByLabelText("Focus, 25 minutes and 0 seconds remaining")).toBeTruthy();
  expect(screen.getByText("Round 1 of 4")).toBeTruthy();
  // Reset stays in place but is disabled until a round starts, so the controls never shift.
  expect(screen.getByRole("button", { name: "Reset" })).toBeDisabled();

  await press("Start focus");
  expect(await screen.findByRole("button", { name: "Pause" })).toBeTruthy();
  expect(state().timer.status).toBe("running");
  expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledWith(
    expect.objectContaining({
      identifier: "pomodoro/" + (noon.getTime() + 25 * min),
      content: expect.objectContaining({ title: "Focus round complete", data: { module: "pomodoro" } }),
    }),
  );
  // Breaks cannot be picked while a round runs.
  expect(screen.getByRole("button", { name: "Short break", disabled: true })).toBeTruthy();

  jest.setSystemTime(noon.getTime() + 10 * min);
  await press("Pause");
  expect(await screen.findByText("Paused · Round 1 of 4")).toBeTruthy();
  expect(state().timer.remaining).toBe(15 * min);
  expect(screen.getByRole("progressbar", {
    name: "Focus, 15 minutes and 0 seconds remaining", value: { now: 40 },
  })).toBeTruthy();
  jest.setSystemTime(noon.getTime() + 40 * min);
  await press("Resume");
  await screen.findByRole("button", { name: "Pause" });
  expect(state().timer.endsAt).toBe(noon.getTime() + 55 * min);

  await advance(16 * min);
  expect(state().sessions).toHaveLength(1);
  expect(state().sessions[0].value).toMatchObject({ startAt: noon.getTime(), minutes: 25, task: null });
  expect(state().timer).toMatchObject({ phase: "short", status: "running", round: 1 });
  expect(await screen.findByText("1 of 8 rounds today")).toBeTruthy();
  expect(screen.getByText("Round 1 of 4 done")).toBeTruthy();
  expect(screen.getByText("25 min focused today")).toBeTruthy();

  await press("Skip");
  await screen.findByRole("button", { name: "Start focus" });
  expect(state().timer).toMatchObject({ phase: "focus", status: "idle", round: 1 });
  expect(state().sessions).toHaveLength(1);
  await screen.unmount();
});

test("settings change lengths and the cycle, and a round links to a To-do task", async () => {
  const taskId = await quickAddTask("Write report");
  await render(<PomodoroScreen />);
  await press("Timer settings");
  // Settings open in the bottom sheet, so the timer keeps its place on the page.
  expect(screen.getByRole("header", { name: "Timer settings" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Close timer settings" })).toBeTruthy();
  await press("50 min");
  await press("3 min");
  await press("3 rounds");
  await fireEvent.press(screen.getByLabelText("Start focus automatically"));
  expect(state().settings).toMatchObject({ focusMinutes: 50, shortMinutes: 3, rounds: 3, autoFocus: true });
  expect(state().timer.remaining).toBe(50 * min);
  expect(screen.getByLabelText("Focus, 50 minutes and 0 seconds remaining")).toBeTruthy();

  await press("Choose a task");
  expect(screen.getByRole("button", { name: "Close task list" })).toBeTruthy();
  await press("Write report");
  expect(await screen.findByRole("button", { name: "Change task" })).toBeTruthy();
  expect(state().timer.task).toBe(taskId);

  await press("Start focus");
  await screen.findByRole("button", { name: "Pause" });
  await advance(50 * min);
  const logged = state().sessions[0].value;
  expect(logged).toMatchObject({ minutes: 50, task: taskId, taskTitle: "Write report" });
  expect(await screen.findByText("50 min · Write report")).toBeTruthy();

  await press("Mark task done");
  await screen.findByText("No task selected");
  expect(selectTodo(useHub.getState().rows).tasks.find((t) => t.id === taskId)?.value.completed).not.toBeNull();
  expect(state().timer.task).toBeNull();
  await screen.unmount();
});

test("Home widget, Insights, notification taps, history and restore", async () => {
  await render(<PomodoroWidget />);
  expect(screen.getByText(/Short break/)).toBeTruthy();
  expect(screen.getByText("2 of 8 rounds today")).toBeTruthy();
  await press("Pause");
  expect(await screen.findByText("Short break · paused")).toBeTruthy();
  await press("Open Pomodoro");
  expect(router.push).toHaveBeenLastCalledWith("/pomodoro");
  await screen.unmount();

  await act(() => handleResponse({ notification: { request: { content: { data: { module: "pomodoro" } } } } } as never));
  expect(router.push).toHaveBeenLastCalledWith("/pomodoro");

  await render(<PomodoroInsights />);
  expect(screen.getByText("Focus rounds")).toBeTruthy();
  expect(screen.getAllByLabelText(/, [0-9]+ focus rounds$/)).toHaveLength(7);
  await screen.unmount();

  const snapshot = encodeBackup(useHub.getState().rows);
  const parsed = JSON.parse(snapshot);
  expect(parsed.version).toBe(10);
  expect(parsed.records.some((r: { kind: string }) => r.kind === "pomodoro.timer")).toBe(false);

  await render(<PomodoroScreen />);
  const first = state().sessions.at(-1)!;
  await fireEvent.press(screen.getAllByRole("button", { name: /^Delete round at / })[1]);
  await act(async () => {});
  expect(state().sessions.map((s) => s.id)).not.toContain(first.id);
  await press("Clear history");
  const popup = usePopupStore.getState().current;
  expect(popup?.title).toBe("Clear focus history?");
  await act(async () => {
    await popup?.onConfirm?.();
    usePopupStore.getState().complete(true);
  });
  expect(state().sessions).toHaveLength(0);
  expect(await screen.findByText("0 of 8 rounds today")).toBeTruthy();
  await screen.unmount();

  // A restart keeps the timer; restoring the older backup keeps the newer tombstones.
  const timer = state().timer;
  useHub.setState({ rows: [] });
  await initialize();
  expect(state().timer).toEqual(timer);
  await restore(snapshot);
  expect(state().sessions).toHaveLength(0);
  expect(state().settings.focusMinutes).toBe(50);
  expect(state().timer).toEqual(timer);
});

test("phase alerts ask for notifications, and a refusal says where to allow them", async () => {
  jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue({ granted: false, canAskAgain: true } as never);
  await savePomodoroSettings({ alerts: false });
  await render(<PomodoroScreen />);
  await press("Timer settings");
  await fireEvent.press(screen.getByLabelText("Phase alerts"));
  await waitFor(() => expect(usePopupStore.getState().current?.title).toBe("Get phase alerts"));
  await act(async () => usePopupStore.getState().complete(false));
  expect(await screen.findByText(/Notifications are off for this app/)).toBeTruthy();
  jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue({ granted: true, canAskAgain: true } as never);
});
