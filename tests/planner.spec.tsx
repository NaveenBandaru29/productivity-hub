import React from "react";
import { Keyboard } from "react-native";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { router, useLocalSearchParams } from "expo-router";
import * as Notifications from "expo-notifications";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { encodeBackup } from "../src/hub/backup";
import { handleResponse } from "../src/hub/module-notifications";
import { initialize, onDataChange, restore, useHub, write } from "../src/hub/storage";
import { usePopupStore } from "../src/hub/popup-store";
import { reconcilePlannerAlerts, quickAddEvent } from "../src/planner/actions";
import { EventEditor } from "../src/planner/editor";
import { selectPlanner } from "../src/planner/model";
import { PlannerInsights, PlannerScreen, PlannerWidget } from "../src/planner/screen";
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

const today = "2024-03-06";
const at = (time: string, date = today) => new Date(date + "T" + time).getTime();
const planner = () => selectPlanner(useHub.getState().rows);
const press = (name: string | RegExp) => fireEvent.press(screen.getByRole("button", { name }));
async function confirmPopup(title: string) {
  const popup = usePopupStore.getState().current;
  expect(popup?.title).toBe(title);
  await act(async () => {
    await popup?.onConfirm?.();
    usePopupStore.getState().complete(true);
  });
}

beforeAll(async () => {
  // Fake only the clock so storage promises and screen ticks still run.
  jest.useFakeTimers({
    now: new Date(today + "T08:00"),
    doNotFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "setImmediate", "nextTick", "queueMicrotask"],
  });
  await initialize();
  // As in the app layout, each saved change reconciles the module's alerts.
  onDataChange(() => void reconcilePlannerAlerts());
});
afterAll(() => jest.useRealTimers());
beforeEach(() => jest.mocked(useLocalSearchParams).mockReturnValue({}));

test("Calendar opens from Apps and quick-adds timed and all-day events", async () => {
  await render(<Apps />);
  await press("Calendar and Daily Planner");
  expect(router.push).toHaveBeenCalledWith("/calendar");
  await screen.unmount();

  await render(<PlannerScreen />, { wrapper: GestureHandlerRootView });
  expect(screen.getByText("Today · 06-Mar-2024")).toBeTruthy();
  expect(screen.getByText("A clear day")).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText("Quick add event"), "Standup at 9 am");
  await press("Add");
  expect(await screen.findByText("Standup")).toBeTruthy();
  expect(screen.getByText("Schedule · 1")).toBeTruthy();
  expect(screen.getByText("9:00 AM – 10:00 AM")).toBeTruthy();
  expect(screen.getByText("Event · 1 h")).toBeTruthy();
  expect(screen.getByText("1 event · 1 h planned")).toBeTruthy();
  expect(screen.getByLabelText("Quick add event").props.value).toBe("");

  await fireEvent.changeText(screen.getByLabelText("Quick add event"), "Dentist tomorrow");
  await press("Add");
  expect(await screen.findByText("Tomorrow · 07-Mar-2024")).toBeTruthy();
  expect(screen.getByText("Dentist")).toBeTruthy();
  expect(screen.getByText("All day · 1")).toBeTruthy();
  expect(planner().events.map((e) => [e.value.title, e.value.date, e.value.start, e.value.end])).toEqual([
    ["Standup", today, "09:00", "10:00"],
    ["Dentist", "2024-03-07", null, null],
  ]);

  // The week strip marks both dates, and month view pages by month.
  expect(screen.getByLabelText("06-Mar-2024").props.accessibilityHint).toBe("Today. Has plans");
  await press("Today");
  expect(await screen.findByText("Today · 06-Mar-2024")).toBeTruthy();
  await press("Show month view");
  expect(screen.getByLabelText("29-Feb-2024")).toBeTruthy();
  await press("Next month");
  expect(screen.getByText(/April 2024/)).toBeTruthy();
  expect(screen.getByText("01-Apr-2024")).toBeTruthy();
  await press("Previous month");
  await press("Previous month");
  expect(screen.getByText(/February 2024/)).toBeTruthy();
  await screen.unmount();
});

test("the editor saves a timed event with an alert and a task, then edits and deletes it", async () => {
  const taskId = await quickAddTask("Prepare slides", null, today);
  await render(<PlannerScreen />, { wrapper: GestureHandlerRootView });
  await press("Add event");
  expect(router.push).toHaveBeenLastCalledWith({ pathname: "/event", params: { date: today } });
  await screen.unmount();

  jest.mocked(useLocalSearchParams).mockReturnValue({ date: today });
  await render(<EventEditor />);
  expect(screen.getByRole("button", { name: "Add event", disabled: true })).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText("Title"), "Team review");
  await press("Set a time");
  expect(screen.getByText("8:30 AM")).toBeTruthy();
  expect(screen.getByText("9:30 AM")).toBeTruthy();
  expect(screen.getByText("1 h · Overlaps Standup")).toBeTruthy();
  await press("Alert 15 min before");
  await press(/^Link task Prepare slides/);
  await fireEvent.changeText(screen.getByLabelText("Notes"), "Room 4");
  await press("Add event");
  await screen.findByRole("button", { name: "Add event", disabled: false });
  expect(router.back).toHaveBeenCalled();
  const saved = planner().events.find((e) => e.value.title === "Team review")!;
  expect(saved.value).toMatchObject({ date: today, start: "08:30", end: "09:30", alert: 15, task: taskId, note: "Room 4" });
  await act(() => reconcilePlannerAlerts());
  expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledWith(
    expect.objectContaining({
      identifier: "planner/" + saved.id + "/" + at("08:15"),
      content: expect.objectContaining({
        title: "Team review",
        body: "Starts at 8:30 AM, in 15 min",
        data: { module: "planner", date: today },
      }),
    }),
  );
  // Its alert is showing by now, beside one that belongs to another tool.
  const shown = "planner/" + saved.id + "/" + at("08:15");
  jest.mocked(Notifications.getPresentedNotificationsAsync).mockResolvedValue(
    [shown, "water/1"].map((identifier) => ({ request: { identifier } })) as never,
  );
  await act(() => reconcilePlannerAlerts());
  expect(Notifications.dismissNotificationAsync).not.toHaveBeenCalled();
  await screen.unmount();

  // The day view flags the overlap with Standup.
  await render(<PlannerScreen />, { wrapper: GestureHandlerRootView });
  expect(screen.getAllByText("Overlaps another event")).toHaveLength(2);
  await press("Edit Team review, 8:30 AM – 9:30 AM");
  expect(router.push).toHaveBeenLastCalledWith({ pathname: "/event", params: { id: saved.id } });
  await screen.unmount();

  jest.mocked(useLocalSearchParams).mockReturnValue({ id: saved.id });
  await render(<EventEditor />);
  expect(screen.getByText("1 h · Overlaps Standup")).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText("Title"), "Team review (moved)");
  await press("All day");
  expect(screen.queryByRole("group", { name: "Alert" })).toBeNull();
  await press("Save event");
  await screen.findByRole("button", { name: "Save event", disabled: false });
  expect(planner().events.find((e) => e.id === saved.id)?.value).toMatchObject({
    title: "Team review (moved)",
    start: null,
    end: null,
    alert: null,
  });
  await act(() => reconcilePlannerAlerts());
  expect(Notifications.dismissNotificationAsync).toHaveBeenCalledWith(shown);
  expect(Notifications.dismissNotificationAsync).not.toHaveBeenCalledWith("water/1");
  jest.mocked(Notifications.getPresentedNotificationsAsync).mockResolvedValue([]);
  await press("Delete event");
  expect(planner().events.find((e) => e.id === saved.id)).toBeUndefined();
  expect(useHub.getState().rows.some((r) => r.kind === "planner.event" && r.id === saved.id && r.deleted)).toBe(true);
  await screen.unmount();
  await render(<EventEditor />);
  expect(screen.getByText("Event unavailable")).toBeTruthy();
  await screen.unmount();
});

test("the day view brings in reminders, tasks and focus rounds and completes them in place", async () => {
  const series = "0d6b6f0e-1f0a-4c55-8f9a-3a7c1b2e4d5f";
  await write([
    {
      kind: "reminders.series",
      id: series,
      updated: 0,
      deleted: false,
      value: {
        id: series,
        details: { title: "Take vitamins", date: today, time: "12:00", note: "", list: null, star: false },
        rule: { kind: "daily" },
        end: null,
      },
    },
    {
      kind: "pomodoro.session",
      id: "round-1",
      updated: 0,
      deleted: false,
      value: { startAt: at("07:00"), endAt: at("07:25"), minutes: 25, task: null, taskTitle: "Inbox zero" },
    },
  ]);
  await render(<PlannerScreen />, { wrapper: GestureHandlerRootView });
  expect(screen.getByText("Take vitamins")).toBeTruthy();
  expect(screen.getByText("Reminder")).toBeTruthy();
  expect(screen.getByText("Inbox zero")).toBeTruthy();
  expect(screen.getByText("Focus · 25 min")).toBeTruthy();
  expect(screen.getByText("Prepare slides")).toBeTruthy();

  await fireEvent.press(screen.getByRole("checkbox", { name: "Take vitamins" }));
  expect(await screen.findByRole("checkbox", { name: "Take vitamins", checked: true })).toBeTruthy();
  await fireEvent.press(screen.getByRole("checkbox", { name: "Prepare slides" }));
  await screen.findByRole("checkbox", { name: "Prepare slides", checked: true });
  expect(selectTodo(useHub.getState().rows).tasks.find((t) => t.value.title === "Prepare slides")?.value.completed).not.toBeNull();

  await press("Edit Take vitamins, 12:00 PM");
  expect(router.push).toHaveBeenLastCalledWith({ pathname: "/edit", params: { series, original: today } });
  await press("Open Pomodoro, Inbox zero, 7:00 AM – 7:25 AM");
  expect(router.push).toHaveBeenLastCalledWith("/pomodoro");
  await screen.unmount();
});

test("the daily plan keeps up to three priorities and a note per date", async () => {
  await quickAddTask("Book flights", null, today);
  await quickAddTask("Pay rent");
  await render(<PlannerScreen />, { wrapper: GestureHandlerRootView });
  expect(screen.getByText("Top priorities · 0 of 3")).toBeTruthy();
  await press("Choose a priority");
  await press("Book flights");
  expect(await screen.findByText("Top priorities · 1 of 3")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Remove Book flights from priorities" })).toBeTruthy();
  await press("Pay rent");
  await screen.findByText("Top priorities · 2 of 3");
  expect(planner().day(today).top).toHaveLength(2);

  await fireEvent.changeText(screen.getByLabelText("Notes for the day"), "Leave by 5");
  await press("Save note");
  await screen.findByText("Top priorities · 2 of 3");
  expect(screen.queryByRole("button", { name: "Save note" })).toBeNull();
  expect(planner().day(today).note).toBe("Leave by 5");

  await press("Remove Pay rent from priorities");
  await screen.findByText("Top priorities · 1 of 3");

  // Another date has its own empty plan.
  await press("Next week");
  expect(await screen.findByText("Top priorities · 0 of 3")).toBeTruthy();
  expect(screen.getByLabelText("Notes for the day").props.value).toBe("");
  await screen.unmount();
});

test("Home widget, Insights, notification taps, restart and restore", async () => {
  const lunch = await quickAddEvent("Lunch with Sam at 1 pm", today, today);
  await render(<PlannerWidget />);
  expect(screen.getByText("Today's plan")).toBeTruthy();
  expect(screen.getByText("2 events left")).toBeTruthy();
  expect(screen.getByText("Lunch with Sam")).toBeTruthy();
  expect(screen.getByText("Priorities: 1 · 0 done")).toBeTruthy();
  await press("Open Calendar");
  expect(router.push).toHaveBeenLastCalledWith("/calendar");
  await screen.unmount();

  await act(() =>
    handleResponse({
      notification: { request: { content: { data: { module: "planner", date: "2024-03-07" } } } },
    } as never),
  );
  expect(router.push).toHaveBeenLastCalledWith({ pathname: "/calendar", params: { date: "2024-03-07" } });
  jest.mocked(useLocalSearchParams).mockReturnValue({ date: "2024-03-07" });
  await render(<PlannerScreen />, { wrapper: GestureHandlerRootView });
  expect(screen.getByText("Tomorrow · 07-Mar-2024")).toBeTruthy();
  await screen.unmount();

  await render(<PlannerInsights />);
  expect(screen.getByText("Planned events")).toBeTruthy();
  expect(screen.getAllByLabelText(/, [0-9]+ events planned$/)).toHaveLength(7);
  expect(screen.getByText("3 events planned overall")).toBeTruthy();
  await press("Open Calendar");
  expect(router.push).toHaveBeenLastCalledWith("/calendar");
  await screen.unmount();

  const snapshot = encodeBackup(useHub.getState().rows);
  expect(JSON.parse(snapshot).version).toBe(11);
  await write([{ ...planner().events.find((e) => e.id === lunch.id)!, deleted: true }]);
  useHub.setState({ rows: [] });
  await initialize();
  expect(planner().day(today).note).toBe("Leave by 5");
  await restore(snapshot);
  await restore(snapshot);
  expect(planner().events.find((e) => e.id === lunch.id)).toBeUndefined();
  expect(planner().events.map((e) => e.value.title)).toEqual(["Standup", "Dentist"]);
});

test("a task carried over from an earlier day names that day", async () => {
  await quickAddTask("Post the parcel 04-Mar-2024");
  const task = selectTodo(useHub.getState().rows).tasks.find((t) => t.value.title.startsWith("Post"))!;
  await write([{ ...task, value: { ...task.value, title: "Post the parcel", due: "2024-03-04" } }]);
  await render(<PlannerScreen />, { wrapper: GestureHandlerRootView });
  expect(screen.getByLabelText("Edit Post the parcel, 04-Mar-2024")).toBeTruthy();
  expect(screen.getByText("Task · Overdue")).toBeTruthy();
  await screen.unmount();
});

test("the floating Add event button steps aside while the keyboard is open", async () => {
  const listeners = new Map<string, Set<(event: never) => void>>();
  const listen = jest.spyOn(Keyboard, "addListener").mockImplementation(((
    name: string,
    listener: (event: never) => void,
  ) => {
    if (!listeners.has(name)) listeners.set(name, new Set());
    listeners.get(name)!.add(listener);
    return { remove: () => listeners.get(name)!.delete(listener) };
  }) as never);
  const send = (name: string) =>
    act(async () => {
      for (const listener of [...(listeners.get(name) ?? [])])
        listener({ endCoordinates: { screenX: 0, screenY: 534, width: 406, height: 370 } } as never);
    });
  try {
    await render(<PlannerScreen />, { wrapper: GestureHandlerRootView });
    expect(screen.getByLabelText("Add event")).toBeTruthy();
    await send("keyboardDidShow");
    expect(screen.queryByLabelText("Add event")).toBeNull();
    expect(screen.getByLabelText("Notes for the day")).toBeTruthy();
    await send("keyboardDidHide");
    expect(screen.getByLabelText("Add event")).toBeTruthy();
  } finally {
    listen.mockRestore();
  }
});

test("an event alert asks for notifications after saving, and an event without one does not", async () => {
  const denied = { granted: false, canAskAgain: true };
  jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue(denied as never);
  jest.mocked(useLocalSearchParams).mockReturnValue({ date: today });
  const add = async (name: string, alert: boolean) => {
    await render(<EventEditor />);
    await fireEvent.changeText(screen.getByLabelText("Title"), name);
    await press("Set a time");
    if (alert) await press("Alert 15 min before");
    await press("Add event");
    await waitFor(() => expect(planner().events.some((e) => e.value.title === name)).toBe(true));
    await act(async () => {});
    await screen.unmount();
  };
  await add("Quiet event", false);
  expect(usePopupStore.getState().current).toBeNull();
  await add("Loud event", true);
  const popup = usePopupStore.getState().current;
  expect(popup?.title).toBe("Get event alerts");
  await act(async () => usePopupStore.getState().complete(false));
  jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue({ granted: true, canAskAgain: true } as never);
});
