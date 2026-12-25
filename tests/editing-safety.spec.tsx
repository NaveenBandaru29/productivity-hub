import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { router, useLocalSearchParams, usePreventRemove } from "expo-router";
import { ActionSheet, SheetField } from "../src/hub/action-sheet";
import { NavigationContext } from "expo-router/react-navigation";
import { GettingStarted, useGettingStarted } from "../src/hub/getting-started";
import { usePopupStore } from "../src/hub/popup-store";
import { initialize, useHub, write } from "../src/hub/storage";
import { ToastHost } from "../src/hub/toast";
import { hideToast, showToast, useToastStore } from "../src/hub/toast-store";
import { TaskEditor } from "../src/todo/editor";
import { TodoScreen } from "../src/todo/screen";
import { selectTodo } from "../src/todo/model";
import { remove, restore, saveReminder } from "../src/reminders/actions";
import { suggestedTime } from "../src/reminders/editor";
import { dayKey, itemsOn } from "../src/reminders/model";
import { selectReminders } from "../src/reminders/records";
import { logDrink } from "../src/water/actions";

const mockFlags = new Map<string, string>();
jest.mock("expo-sqlite", () => require("./finance-mocks.cjs").sqlite());
jest.mock("expo-sqlite/kv-store", () => ({
  __esModule: true,
  default: {
    getItemAsync: async (key: string) => mockFlags.get(key) ?? null,
    setItemAsync: async (key: string, value: string) => void mockFlags.set(key, value),
  },
}));
jest.mock("expo-notifications", () => require("./finance-mocks.cjs").notifications());
jest.mock("expo-router", () => require("./finance-mocks.cjs").router());
jest.mock("expo-crypto", () => require("./finance-mocks.cjs").crypto());
jest.mock("@react-native-community/datetimepicker", () => () => null);

const press = (name: string | RegExp) => fireEvent.press(screen.getByRole("button", { name }));
const guard = () => jest.mocked(usePreventRemove).mock.lastCall!;
const tasks = () => selectTodo(useHub.getState().rows).tasks;

beforeAll(initialize);
beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(useLocalSearchParams).mockReturnValue({});
  usePopupStore.setState({ current: null, queue: [], busy: false, error: null });
  hideToast();
});

test("a changed editor asks before leaving, a clean or saved one does not", async () => {
  await render(<TaskEditor />);
  expect(guard()[0]).toBe(false);
  await fireEvent.changeText(screen.getByLabelText("Title"), "Pay rent");
  expect(guard()[0]).toBe(true);

  const repeat = jest.fn();
  await act(async () => guard()[1]?.({ repeat, data: { action: { type: "GO_BACK" } } } as never));
  const popup = usePopupStore.getState().current;
  expect(popup?.title).toBe("Discard these changes?");
  expect(popup?.cancelLabel).toBe("Keep editing");
  expect(repeat).not.toHaveBeenCalled();
  await act(async () => usePopupStore.getState().complete(false));
  expect(screen.getByLabelText("Title").props.value).toBe("Pay rent");

  await press("Add task");
  await screen.findByRole("button", { name: "Add task" });
  expect(guard()[0]).toBe(false);
  expect(router.back).toHaveBeenCalledTimes(1);
  expect(useToastStore.getState().current?.message).toBe("Task added");
});

test("a step still being typed is saved with the task", async () => {
  await render(<TaskEditor />);
  await fireEvent.changeText(screen.getByLabelText("Title"), "Pack");
  await fireEvent.changeText(screen.getByLabelText("New step"), "Charger");
  await press("Add task");
  await screen.findByRole("button", { name: "Add task" });
  expect(tasks().find((t) => t.value.title === "Pack")?.value.subtasks).toMatchObject([
    { title: "Charger", done: false },
  ]);
});

test("completing or deleting a task can be undone from the message", async () => {
  const task = tasks().find((t) => t.value.title === "Pack")!;
  await render(
    <>
      <TodoScreen />
      <ToastHost />
    </>,
  );
  await fireEvent.press(screen.getByRole("checkbox", { name: /Pack/ }));
  expect(await screen.findByText("Task completed")).toBeTruthy();
  expect(tasks().find((t) => t.id === task.id)?.value.completed).not.toBeNull();
  await press("Undo");
  expect(tasks().find((t) => t.id === task.id)?.value.completed).toBeNull();
  expect(screen.queryByText("Task completed")).toBeNull();
  await screen.unmount();

  jest.mocked(useLocalSearchParams).mockReturnValue({ id: task.id });
  await render(
    <>
      <TaskEditor />
      <ToastHost />
    </>,
  );
  await press("Delete task");
  expect(tasks().some((t) => t.id === task.id)).toBe(false);
  await press("Undo");
  expect(tasks().find((t) => t.id === task.id)?.value.subtasks).toHaveLength(1);
});

test("a swiped-away reminder can be put back, whether single or repeating", async () => {
  const today = dayKey(new Date());
  const details = { title: "Stretch", date: today, time: null, list: null, note: "", star: false };
  for (const rule of [{ kind: "once" as const }, { kind: "daily" as const }]) {
    await saveReminder(details, rule);
    const mine = () => itemsOn(selectReminders(useHub.getState().rows), today, today).filter((i) => i.details.title === "Stretch");
    const [item] = mine();
    await remove(item, "one");
    expect(mine()).toHaveLength(0);
    await restore(item);
    expect(mine()).toHaveLength(1);
    await remove(item, "one");
  }
});

test("a new time never starts in the past", () => {
  const at = (h: number, m = 0) => new Date(2026, 11, 25, h, m);
  expect(suggestedTime("2026-12-25", at(8, 59))).toBe("09:00");
  expect(suggestedTime("2026-12-25", at(14, 19))).toBe("15:00");
  expect(suggestedTime("2026-12-25", at(23, 10))).toBe("23:59");
  expect(suggestedTime("2026-12-26", at(14, 19))).toBe("09:00");
});

test("a mistaken drink can be undone and the goal is marked once", async () => {
  await write([
    { kind: "water.goal", id: "daily", updated: 0, deleted: false, value: { ml: 500 } },
  ]);
  const drinks = () =>
    useHub.getState().rows.filter((r) => r.kind === "water.drink" && !r.deleted).length;
  await logDrink(250);
  expect(useToastStore.getState().current?.message).toBe("250 mL added");
  await logDrink(250);
  expect(useToastStore.getState().current?.message).toBe("Daily water goal reached");
  await logDrink(250);
  expect(useToastStore.getState().current?.message).toBe("250 mL added");
  expect(drinks()).toBe(3);
  await act(async () => useToastStore.getState().current?.action?.onPress());
  expect(drinks()).toBe(2);
});

test("a message leaves by itself and a newer one replaces it", async () => {
  jest.useFakeTimers();
  try {
    await render(<ToastHost />);
    await act(async () => showToast("First"));
    await act(async () => showToast("Second"));
    expect(screen.queryByText("First")).toBeNull();
    expect(screen.getByText("Second")).toBeTruthy();
    await act(async () => jest.advanceTimersByTime(4000));
    expect(screen.queryByText("Second")).toBeNull();
  } finally {
    jest.useRealTimers();
  }
});

test("a sheet with a form keeps Save in view and asks before closing once changed", async () => {
  function Form() {
    const [name, setName] = React.useState("");
    return (
      <ActionSheet
        title="Example"
        closeLabel="Close example"
        onClose={() => {}}
        form={name}
        actions={<SaveStub />}
      >
        <SheetField label="Name" value={name} onChangeText={setName} />
      </ActionSheet>
    );
  }
  await render(<Form />);
  expect(screen.getByText("Save example")).toBeTruthy();
  await press("Close example");
  expect(usePopupStore.getState().current).toBeNull();
  await fireEvent.changeText(screen.getByLabelText("Name"), "Groceries");
  await press("Close example");
  expect(usePopupStore.getState().current?.title).toBe("Discard these changes?");
});

test("a sheet closes when its screen is left, such as by a link inside it or a notification", async () => {
  // A stand-in for the screen's navigation: only its blur event matters.
  const listeners = new Map<string, () => void>();
  const navigation = {
    addListener: (event: string, listener: () => void) => {
      listeners.set(event, listener);
      return () => listeners.delete(event);
    },
  } as unknown as React.ContextType<typeof NavigationContext>;
  const onClose = jest.fn();
  const { Text } = require("react-native");
  const view = await render(
    <NavigationContext.Provider value={navigation}>
      <ActionSheet title="Example" closeLabel="Close example" onClose={onClose}>
        <Text>Inside</Text>
      </ActionSheet>
    </NavigationContext.Provider>,
  );
  expect(listeners.has("blur")).toBe(true);
  expect(onClose).not.toHaveBeenCalled();
  await act(async () => listeners.get("blur")!());
  expect(onClose).toHaveBeenCalledTimes(1);
  // Closing the sheet stops listening.
  await view.unmount();
  expect(listeners.has("blur")).toBe(false);
});

function SaveStub() {
  const { Text } = require("react-native");
  return <Text>Save example</Text>;
}

function Start() {
  const { open, dismiss } = useGettingStarted();
  return open ? <GettingStarted onDismiss={dismiss} /> : null;
}

test("first steps greet an empty hub only, tick off from real data and stay dismissed", async () => {
  await render(<Start />);
  expect(screen.queryByText("Welcome to your hub")).toBeNull();
  await screen.unmount();
  expect(mockFlags.get("home.getting-started")).toBe("done");

  mockFlags.clear();
  const rows = useHub.getState().rows;
  await act(async () => useHub.setState({ rows: [] }));
  await render(<Start />);
  expect(await screen.findByText("Welcome to your hub")).toBeTruthy();
  await press("Add your first reminder");
  expect(router.push).toHaveBeenCalledWith("/edit");
  await act(async () => useHub.setState({ rows: rows.filter((r) => r.kind === "water.goal") }));
  expect(screen.getByText("1 of 3 done")).toBeTruthy();
  await press(/Skip/);
  expect(screen.queryByText("Welcome to your hub")).toBeNull();
  await screen.unmount();
  await render(<Start />);
  expect(screen.queryByText("Welcome to your hub")).toBeNull();
  await act(async () => useHub.setState({ rows }));
});
