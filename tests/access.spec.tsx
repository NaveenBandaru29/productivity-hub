import React from "react";
import { Linking } from "react-native";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import * as Audio from "expo-audio";
import * as N from "expo-notifications";
import { askAccess, type AccessStep } from "../src/hub/access";
import { PopupHost } from "../src/hub/popup";
import { usePopupStore } from "../src/hub/popup-store";
import { useHub } from "../src/hub/storage";
import type { Row } from "../src/hub/backup";
import { Recorder } from "../src/notes/voice";
import { ReminderControls } from "../src/water/controls";
import { askForBlocking, blockingNeeds, connectUsage } from "../src/wellbeing/access";
import { LimitsPanel } from "../src/wellbeing/limits-panel";
import { requestWellbeingAlerts } from "../src/wellbeing/notification-access";
import type { UsageStatus } from "../src/wellbeing/usage";
import * as usage from "../src/wellbeing/usage";

const mockFlags = new Map<string, string>();
jest.mock("expo-sqlite/kv-store", () => ({
  __esModule: true,
  default: {
    getItemAsync: async (key: string) => mockFlags.get(key) ?? null,
    setItemAsync: async (key: string, value: string) => void mockFlags.set(key, value),
  },
}));
jest.mock("expo-notifications", () => require("./finance-mocks.cjs").notifications());
jest.mock("expo-audio", () => ({
  RecordingPresets: { HIGH_QUALITY: {} },
  getRecordingPermissionsAsync: jest.fn(),
  requestRecordingPermissionsAsync: jest.fn(),
  setAudioModeAsync: jest.fn(async () => {}),
  useAudioRecorder: () => mockRecorder,
  useAudioRecorderState: () => ({ isRecording: false, durationMillis: 0 }),
}));
const mockRecorder = { prepareToRecordAsync: jest.fn(async () => {}), record: jest.fn(), stop: jest.fn(async () => {}), uri: null };
jest.mock("expo-router", () => ({
  usePreventRemove: jest.fn(() => () => {}),
  router: { push: jest.fn(), setParams: jest.fn() },
  useLocalSearchParams: () => ({}),
}));
jest.mock("expo-crypto", () => ({ randomUUID: () => require("node:crypto").randomUUID() }));
let mockRecords: Row[] = [];
jest.mock("../src/hub/database", () => ({
  loadRecords: async () => mockRecords,
  saveRecords: async (rows: Row[]) => void (mockRecords = [...mockRecords, ...rows]),
}));
let mockStatus: UsageStatus;
const mockDays = [{ date: "2024-03-06", apps: [{ packageName: "demo.Reader", label: "Reader", category: "News", launches: 1, durationMs: 1 }] }];
jest.mock("../src/wellbeing/usage-context", () => ({
  refreshUsage: jest.fn(async () => {}),
  useWellbeingUsage: () => ({ days: mockDays, loading: false, error: null, refresh: jest.fn(), status: mockStatus }),
}));
jest.mock("../src/wellbeing/usage", () => ({
  ...jest.requireActual("../src/wellbeing/usage"),
  getUsageStatus: jest.fn(async () => mockStatus),
  setUsageEnabled: jest.fn(async (enabled: boolean) => void (mockStatus = { ...mockStatus, enabled })),
  openUsageSettings: jest.fn(async () => {
    mockStatus = { ...mockStatus, granted: true };
    return true;
  }),
  openRestrictionSettings: jest.fn(async () => {
    mockStatus = { ...mockStatus, restrictionConnected: true };
    return true;
  }),
  openBatterySettings: jest.fn(async () => {
    mockStatus = { ...mockStatus, batteryUnrestricted: true };
    return true;
  }),
}));

const ready = {
  supported: true,
  granted: true,
  enabled: true,
  locked: false,
  notificationsGranted: true,
  restrictionSupported: true,
  restrictionMode: "overlay",
  restrictionConnected: true,
  batteryUnrestricted: true,
} as UsageStatus;
const nothing = { ...ready, granted: false, enabled: false, restrictionConnected: false, batteryUnrestricted: false };
const waterDefaults = { goalMl: 2000, unit: "ml", alerts: false, times: [] } as never;
const title = () => usePopupStore.getState().current?.title;
const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};
const show = (children?: React.ReactNode) =>
  render(
    <SafeAreaProvider initialMetrics={metrics}>
      {children}
      <PopupHost animate={false} />
    </SafeAreaProvider>,
  );
const step = (over: Partial<AccessStep> = {}) => {
  let on = false;
  return {
    id: "camera",
    icon: "eye",
    title: "Camera",
    why: "Scans a receipt.",
    granted: jest.fn(async () => on),
    allow: jest.fn(async () => void (on = true)),
    ...over,
  } as AccessStep;
};

beforeEach(() => {
  jest.clearAllMocks();
  mockFlags.clear();
  mockStatus = ready;
  mockRecords = [];
  useHub.setState({ rows: [], ready: true });
  usePopupStore.setState({ current: null, queue: [], busy: false, error: null });
});

test("nothing shows when access is already there", async () => {
  await expect(
    askAccess({ title: "Scan", icon: "eye", steps: [step({ granted: async () => true })] }),
  ).resolves.toBe(true);
  expect(title()).toBeUndefined();
});

test("one missing step says why first, and Not now leaves the device alone", async () => {
  await show();
  const camera = step();
  const ask = () => askAccess({ title: "Scan receipts", icon: "eye", steps: [camera] });
  let answer = ask();
  expect(await screen.findByText("Camera: Scans a receipt.")).toBeTruthy();
  await fireEvent.press(screen.getByText("Not now"));
  await expect(answer).resolves.toBe(false);
  expect(camera.allow).not.toHaveBeenCalled();

  answer = ask();
  await fireEvent.press(await screen.findByText("Allow"));
  await expect(answer).resolves.toBe(true);
  expect(camera.allow).toHaveBeenCalledTimes(1);
});

test("optional access is offered once and never counts as refused", async () => {
  await show();
  const extra = step({ once: "test.offered" });
  const ask = () => askAccess({ title: "Be on time", icon: "bell", steps: [extra] });
  const answer = ask();
  await fireEvent.press(await screen.findByText("Not now"));
  await expect(answer).resolves.toBe(true);
  await expect(ask()).resolves.toBe(true);
  expect(title()).toBeUndefined();
});

test("a setting that cannot open explains the way there", async () => {
  await show();
  void askAccess({
    title: "Two things",
    icon: "eye",
    steps: [
      step({ allow: async () => { throw new Error("Open Android Settings yourself."); } }),
      step({ id: "b", title: "Contacts" }),
    ],
  });
  await fireEvent.press(await screen.findByLabelText("Camera, Allow"));
  expect(await screen.findByText("Open Android Settings yourself.")).toBeTruthy();
});

test("blocking names what is missing, and stays quiet where battery use is unknown", () => {
  expect(blockingNeeds(nothing)).toEqual(["Usage access", "Display over other apps", "Unrestricted battery"]);
  expect(blockingNeeds(ready)).toEqual([]);
  // Builds from before the battery check do not report it.
  expect(blockingNeeds({ ...ready, batteryUnrestricted: undefined })).toEqual([]);
  expect(
    blockingNeeds({ ...nothing, granted: true, enabled: true, restrictionMode: "accessibility" }),
  ).toEqual(["Accessibility access"]);
});

test("blocking walks through all three switches and ticks each one off", async () => {
  mockStatus = nothing;
  await show();
  const answer = askForBlocking(nothing);
  for (const [name, open] of [
    ["Usage access", usage.openUsageSettings],
    ["Display over other apps", usage.openRestrictionSettings],
    ["Unrestricted battery", usage.openBatterySettings],
  ] as const) {
    await fireEvent.press(await screen.findByLabelText(name + ", Allow"));
    expect(open).toHaveBeenCalledTimes(1);
    expect(await screen.findByLabelText(name + ", On")).toBeTruthy();
  }
  expect(usage.setUsageEnabled).toHaveBeenCalledWith(true);
  await fireEvent.press(screen.getByText("Done"));
  await expect(answer).resolves.toBe(true);
});

test("turning blocking on asks for what is missing, and only then", async () => {
  const draft = async () => {
    await fireEvent.press(screen.getByRole("button", { name: "Add daily limit" }));
    await fireEvent.press(screen.getByRole("button", { name: /Reader/ }));
    // Choosing an app is not a reason to ask yet.
    expect(title()).toBeUndefined();
    await fireEvent.press(screen.getByLabelText("Block when limit is reached"));
    await act(async () => {});
  };
  const view = await show(<LimitsPanel />);
  await draft();
  expect(title()).toBeUndefined();
  expect(screen.queryByText(/Blocking still needs/)).toBeNull();
  await view.unmount();

  mockStatus = { ...ready, batteryUnrestricted: false };
  await show(<LimitsPanel />);
  await draft();
  expect(title()).toBe("Set up app blocking");
  await fireEvent.press(screen.getByText("Not now"));
  await waitFor(() => expect(title()).toBeUndefined());
  // The choice stays, and the sheet keeps saying what is left to do.
  expect(screen.getByText(/Blocking still needs.*Unrestricted battery/)).toBeTruthy();
});

test.each([
  ["warnings", "Get limit notifications"],
  ["sessionAlerts", "Get focus alerts"],
] as const)("Wellbeing %s ask for notifications", async (kind, name) => {
  jest.mocked(N.getPermissionsAsync).mockResolvedValue({ granted: false, canAskAgain: true } as never);
  await show();
  const answer = requestWellbeingAlerts(kind);
  await waitFor(() => expect(title()).toBe(name));
  await fireEvent.press(await screen.findByText("Not now"));
  await expect(answer).resolves.toBe(false);
});

test("hydration reminders ask for notifications and stay on when refused", async () => {
  jest.mocked(N.getPermissionsAsync).mockResolvedValue({ granted: false, canAskAgain: true } as never);
  await show(<ReminderControls prefs={waterDefaults} />);
  await fireEvent.press(screen.getByLabelText("Daily hydration notifications"));
  await waitFor(() => expect(title()).toBe("Get hydration reminders"));
  await fireEvent.press(await screen.findByText("Not now"));
  await waitFor(() =>
    expect(useHub.getState().rows.some((r) => (r.value as { alerts?: boolean }).alerts)).toBe(true),
  );
});

test("screen time explains usage access, then opens its setting", async () => {
  mockStatus = nothing;
  await show();
  const done = connectUsage();
  await waitFor(() => expect(title()).toBe("See your screen time"));
  expect(usage.openUsageSettings).not.toHaveBeenCalled();
  await fireEvent.press(await screen.findByText("Allow"));
  await done;
  expect(mockStatus).toMatchObject({ granted: true, enabled: true });
});

test("recording asks for the microphone first, and opens Settings once Android stops asking", async () => {
  const open = jest.spyOn(Linking, "openSettings").mockResolvedValue();
  const refused = { granted: false, canAskAgain: false };
  jest.mocked(Audio.getRecordingPermissionsAsync).mockResolvedValue(refused as never);
  // Android answers at once when it no longer shows the question.
  jest.mocked(Audio.requestRecordingPermissionsAsync).mockResolvedValue(refused as never);
  await show(<Recorder save={jest.fn()} />);
  await fireEvent.press(screen.getByRole("button", { name: /record/i }));
  await waitFor(() => expect(title()).toBe("Record a voice note"));
  expect(Audio.requestRecordingPermissionsAsync).not.toHaveBeenCalled();
  await fireEvent.press(await screen.findByText("Allow"));
  await waitFor(() => expect(open).toHaveBeenCalledTimes(1));
  await act(async () => {});
  expect(mockRecorder.record).not.toHaveBeenCalled();
});
