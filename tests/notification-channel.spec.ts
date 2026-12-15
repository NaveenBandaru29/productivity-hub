import { isRunningInExpoGo } from "expo";
import { notificationChannel, supportsCustomChannels } from "../src/hub/notification-channel";

jest.mock("expo", () => ({ isRunningInExpoGo: jest.fn() }));
jest.mock("react-native", () => ({ Platform: { OS: "android" } }));

test("Android Expo Go uses the host default for every local alert", () => {
  jest.mocked(isRunningInExpoGo).mockReturnValue(true);
  expect(supportsCustomChannels()).toBe(false);
  for (const id of ["reminders", "water", "wellbeing"]) {
    expect(notificationChannel(id)).toEqual({});
  }
});

test("installed Android builds retain the separate module channels", () => {
  jest.mocked(isRunningInExpoGo).mockReturnValue(false);
  expect(supportsCustomChannels()).toBe(true);
  for (const id of ["reminders", "water", "wellbeing"]) {
    expect(notificationChannel(id)).toEqual({ channelId: id });
  }
});
