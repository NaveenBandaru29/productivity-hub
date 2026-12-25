import { act, fireEvent, render, screen } from "@testing-library/react-native";
import * as Haptics from "expo-haptics";
import { Platform, Text } from "react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";
import { Touch } from "../src/hub/motion";
import { PopupHost } from "../src/hub/popup";
import { openPopup, usePopupStore } from "../src/hub/popup-store";
import { ToggleSwitch } from "../src/hub/toggle-switch";

jest.mock("expo-haptics", () => ({
  // The values expo-haptics itself uses.
  AndroidHaptics: { Virtual_Key: "virtual-key", Clock_Tick: "clock-tick", Long_Press: "long-press", Confirm: "confirm", Reject: "reject" },
  ImpactFeedbackStyle: { Light: "light", Medium: "medium", Heavy: "heavy" },
  NotificationFeedbackType: { Success: "success", Warning: "warning", Error: "error" },
  performAndroidHapticsAsync: jest.fn(async () => {}),
  notificationAsync: jest.fn(async () => {}),
  selectionAsync: jest.fn(async () => {}),
  impactAsync: jest.fn(async () => {}),
}));

const effect = Haptics.performAndroidHapticsAsync as jest.Mock;
let os: { restore: () => void };
beforeEach(() => {
  os = jest.replaceProperty(Platform, "OS", "android");
  jest.clearAllMocks();
});
afterEach(() => os.restore());

test("a press taps, a choice ticks, a hold knocks, and a disabled control is silent", async () => {
  const hold = jest.fn();
  await render(
    <>
      <Touch accessibilityLabel="Open" onPress={() => {}} onLongPress={hold}><Text>Open</Text></Touch>
      <Touch accessibilityLabel="Off" disabled onPress={() => {}}><Text>Off</Text></Touch>
      <ToggleSwitch label="Alerts" value={false} onValueChange={() => {}} />
    </>,
  );
  await fireEvent.press(screen.getByLabelText("Open"));
  await fireEvent.press(screen.getByLabelText("Off"));
  await fireEvent.press(screen.getByLabelText("Alerts"));
  await fireEvent(screen.getByLabelText("Open"), "longPress");
  expect(hold).toHaveBeenCalledTimes(1);
  expect(effect.mock.calls.flat()).toEqual(["virtual-key", "clock-tick", "long-press"]);
});

test("an older Android falls back to a plain effect", async () => {
  effect.mockRejectedValueOnce(new Error("not supported"));
  await render(<Touch accessibilityLabel="Open" onPress={() => {}}><Text>Open</Text></Touch>);
  await fireEvent.press(screen.getByLabelText("Open"));
  expect(Haptics.impactAsync).toHaveBeenCalledWith("light");
});

test("a delete warns when it asks and knocks only once it is done", async () => {
  await render(
    <SafeAreaInsetsContext.Provider value={{ top: 0, right: 0, bottom: 0, left: 0 }}>
      <PopupHost animate={false} />
    </SafeAreaInsetsContext.Provider>,
  );
  const ask = (onConfirm: () => Promise<void>) =>
    act(async () => openPopup({ tone: "danger", title: "Delete it?", confirmLabel: "Delete", onConfirm }));
  await ask(async () => { throw new Error("Storage is full"); });
  expect(Haptics.notificationAsync).toHaveBeenLastCalledWith("warning");
  await fireEvent.press(screen.getByText("Delete"));
  expect(await screen.findByText("Storage is full")).toBeTruthy();
  expect(effect).toHaveBeenLastCalledWith("reject");
  expect(Haptics.impactAsync).not.toHaveBeenCalled();
  await act(async () => usePopupStore.setState({ current: null, queue: [], busy: false, error: null }));
  await ask(async () => {});
  await fireEvent.press(screen.getByText("Delete"));
  expect(Haptics.impactAsync).toHaveBeenCalledWith("heavy");
});
