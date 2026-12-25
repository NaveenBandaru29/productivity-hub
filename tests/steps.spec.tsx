import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { AppState, Linking } from "react-native";
import { router } from "expo-router";
import { initialize, useHub, write } from "../src/hub/storage";
import { useToastStore } from "../src/hub/toast-store";
import { dayKey, shiftDay } from "../src/reminders/model";
import { usePopupStore } from "../src/hub/popup-store";
import { StepSettings } from "../src/steps/settings-sheet";
import { stepCounter } from "../src/steps/native";
import { selectSteps } from "../src/steps/model";
import { StepInsights, StepsScreen, StepWidget } from "../src/steps/screen";
import { stopCounting, syncSteps, useStepStatus, useStepSync } from "../src/steps/tracking";
import Apps from "../app/(tabs)/apps";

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
jest.mock("expo-router", () => ({
  usePreventRemove: jest.fn(() => () => {}),
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: jest.fn(() => ({})),
}));
jest.mock("expo-crypto", () => ({ randomUUID: () => require("node:crypto").randomUUID() }));
jest.mock("@react-native-community/datetimepicker", () => () => null);
jest.mock("../src/steps/native", () => ({
  stepCounter: {
    availability: jest.fn(),
    getPermission: jest.fn(),
    requestPermission: jest.fn(),
    subscribe: jest.fn(),
    unsubscribe: jest.fn(),
    read: jest.fn(),
  },
}));

const phone = jest.mocked(stepCounter!);
const today = dayKey(new Date());
const allowed = { granted: true, canAskAgain: true };
const press = (name: string | RegExp) => fireEvent.press(screen.getByRole("button", { name }));
const saved = () => selectSteps(useHub.getState().rows).days.get(today);
const counted = (steps: number) =>
  phone.read.mockResolvedValue([{ start: new Date().setMinutes(0, 0, 0), steps }]);

beforeEach(async () => {
  jest.clearAllMocks();
  mockFlags.clear();
  phone.availability.mockResolvedValue("ready");
  phone.getPermission.mockResolvedValue(allowed);
  phone.requestPermission.mockResolvedValue(allowed);
  phone.subscribe.mockResolvedValue();
  phone.unsubscribe.mockResolvedValue();
  phone.read.mockResolvedValue([]);
  useStepStatus.setState({ status: "loading", canAsk: true });
  await initialize();
  const rows = useHub.getState().rows.filter((r) => r.kind.startsWith("steps."));
  if (rows.length) await write(rows.map((r) => ({ ...r, deleted: true })));
});

test("Steps opens from Apps, asks only on Turn on, then shows today's count", async () => {
  await render(<Apps />);
  await press("Step Tracker");
  expect(router.push).toHaveBeenCalledWith("/steps");
  await screen.unmount();

  counted(2500);
  await render(<StepsScreen />);
  expect(await screen.findByText("Count your steps")).toBeTruthy();
  expect(phone.requestPermission).not.toHaveBeenCalled();
  expect(phone.subscribe).not.toHaveBeenCalled();
  await press("Turn on");
  expect(await screen.findByLabelText("2,500 of 8,000 steps today")).toBeTruthy();
  expect(screen.getByText("5,500 steps to go")).toBeTruthy();
  expect(phone.subscribe).toHaveBeenCalled();
  expect(saved()).toBe(2500);
});

/** Android's answer after `ms` with its question on screen, as Expo reports it. */
function refuse(canAskAgain: boolean, ms: number) {
  const answer = { granted: false, canAskAgain };
  let now = Date.now();
  jest.spyOn(Date, "now").mockImplementation(() => now);
  phone.requestPermission.mockImplementation(async () => {
    now += ms;
    phone.getPermission.mockResolvedValue(answer);
    return answer;
  });
}

test("closing Android's question with Back still offers to ask again", async () => {
  const open = jest.spyOn(Linking, "openSettings").mockResolvedValue();
  // Expo reports a dismissal as final, now and whenever the hub reopens.
  refuse(false, 1500);
  await render(<StepsScreen />);
  await screen.findByText("Count your steps");
  await press("Turn on");
  await screen.findByText("Allow physical activity");
  await act(() => syncSteps());
  phone.requestPermission.mockImplementation(async () => {
    phone.getPermission.mockResolvedValue(allowed);
    return allowed;
  });
  counted(30);
  await press("Allow");
  expect(await screen.findByLabelText("30 of 8,000 steps today")).toBeTruthy();
  expect(open).not.toHaveBeenCalled();
  jest.restoreAllMocks();
});

test("refusing once asks again without mentioning Settings", async () => {
  refuse(true, 1500);
  await render(<StepsScreen />);
  await screen.findByText("Count your steps");
  await press("Turn on");
  expect(await screen.findByRole("button", { name: "Allow" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Open app settings" })).toBeNull();
  jest.restoreAllMocks();
});

test("a final refusal opens settings, and allowing it there is enough", async () => {
  const open = jest.spyOn(Linking, "openSettings").mockResolvedValue();
  refuse(false, 60);
  await render(<StepsScreen />);
  await screen.findByText("Count your steps");
  await press("Turn on");
  await waitFor(() => expect(open).toHaveBeenCalledTimes(1));
  // Still reachable by hand, should Android take long to stay silent.
  await fireEvent.press(await screen.findByRole("button", { name: "Open app settings" }));
  expect(open).toHaveBeenCalledTimes(2);
  expect(phone.subscribe).not.toHaveBeenCalled();
  phone.getPermission.mockResolvedValue(allowed);
  counted(10);
  await act(() => syncSteps());
  expect(screen.getByLabelText("10 of 8,000 steps today")).toBeTruthy();
  jest.restoreAllMocks();
});

test("a failed reading keeps the saved total, and Try again recovers", async () => {
  mockFlags.set("steps.counting", "1");
  counted(4000);
  await render(<StepsScreen />);
  expect(await screen.findByLabelText("4,000 of 8,000 steps today")).toBeTruthy();
  phone.read.mockRejectedValue(new Error("offline"));
  await act(() => syncSteps());
  expect(screen.getByText("Steps could not be read")).toBeTruthy();
  expect(screen.getByLabelText("4,000 of 8,000 steps today")).toBeTruthy();
  counted(4100);
  await press("Try again");
  expect(await screen.findByLabelText("4,100 of 8,000 steps today")).toBeTruthy();
  expect(screen.queryByText("Steps could not be read")).toBeNull();
});

test("old Play services and missing Play services each say what to do", async () => {
  phone.availability.mockResolvedValue("update");
  await render(<StepsScreen />);
  expect(await screen.findByText("Update Google Play services")).toBeTruthy();
  phone.availability.mockResolvedValue("missing");
  await act(() => syncSteps());
  expect(screen.getByText("Steps need the Android app")).toBeTruthy();
});

test("the goal is checked before it saves, and the chart follows it", async () => {
  mockFlags.set("steps.counting", "1");
  counted(5000);
  await render(<StepsScreen />);
  await screen.findByLabelText("5,000 of 8,000 steps today");
  await press("Step settings");
  const field = screen.getByLabelText("Daily goal (steps)");
  await fireEvent.changeText(field, "50");
  expect(screen.getByRole("button", { name: "Save goal" })).toBeDisabled();
  await fireEvent.changeText(field, "5000");
  await press("Save goal");
  expect(await screen.findByLabelText("5,000 of 5,000 steps today")).toBeTruthy();
  expect(screen.getAllByText("Goal reached").length).toBeTruthy();
  expect(screen.getByLabelText(/^Today, .*5,000 steps, goal reached$/)).toBeTruthy();
  expect(useToastStore.getState().current?.message).toBe("Daily goal set to 5,000 steps");
});

test("stopping saves the last count first and keeps the history", async () => {
  mockFlags.set("steps.counting", "1");
  counted(700);
  await stopCounting();
  expect(saved()).toBe(700);
  expect(phone.unsubscribe).toHaveBeenCalledTimes(1);
  expect(useStepStatus.getState().status).toBe("off");
  phone.read.mockClear();
  await syncSteps();
  expect(phone.read).not.toHaveBeenCalled();
});

test("reopening the hub reads again, and calls made together share one read", async () => {
  mockFlags.set("steps.counting", "1");
  let change: (state: "active" | "background") => void = () => {};
  jest.spyOn(AppState, "addEventListener").mockImplementation((_, fn) => {
    change = fn as typeof change;
    return { remove: jest.fn() } as never;
  });
  const Root = () => {
    useStepSync();
    return null;
  };
  await render(<Root />);
  await act(() => syncSteps());
  const first = phone.read.mock.calls.length;
  await act(async () => {
    change("background");
    change("active");
    void syncSteps();
    await syncSteps();
  });
  expect(phone.read).toHaveBeenCalledTimes(first + 1);
  jest.restoreAllMocks();
});

test("the Home widget never shows a false zero, and Insights reports the week", async () => {
  await syncSteps();
  await render(<StepWidget />);
  expect(screen.getByText("Step counting is off.")).toBeTruthy();
  await press("Set up steps");
  expect(router.push).toHaveBeenCalledWith("/steps");
  await screen.unmount();
  const yesterday = shiftDay(today, -1);
  await write([{ kind: "steps.day", id: yesterday, updated: 0, deleted: false, value: { day: yesterday, steps: 9000 } }]);
  await render(<StepInsights />);
  expect(screen.getByLabelText(/, 9,000 steps, goal reached$/)).toBeTruthy();
  expect(screen.getAllByLabelText(/not counted$/)).toHaveLength(6);
  await press("Open step tracker");
  expect(router.push).toHaveBeenCalledWith("/steps");
});

test("Count my steps in settings asks for Physical activity when it was withdrawn", async () => {
  await render(<StepsScreen />);
  mockFlags.set("steps.counting", "1");
  await act(() => syncSteps());
  await act(() => stopCounting());
  phone.subscribe.mockClear();
  phone.getPermission.mockResolvedValue({ granted: false, canAskAgain: true });
  phone.requestPermission.mockImplementation(async () => {
    phone.getPermission.mockResolvedValue(allowed);
    return allowed;
  });
  await render(<StepSettings goal={8000} onClose={jest.fn()} />);
  await fireEvent.press(screen.getByLabelText("Count my steps"));
  await waitFor(() => expect(usePopupStore.getState().current?.title).toBe("Count your steps"));
  expect(phone.requestPermission).not.toHaveBeenCalled();
  expect(phone.subscribe).not.toHaveBeenCalled();
  await act(async () => {
    await usePopupStore.getState().current?.onConfirm?.();
    usePopupStore.getState().complete(true);
  });
  expect(phone.requestPermission).toHaveBeenCalled();
  await waitFor(() => expect(phone.subscribe).toHaveBeenCalled());
});
