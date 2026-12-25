import { Linking } from "react-native";
import * as N from "expo-notifications";
import { askPermission } from "../src/hub/ask-permission";
import { allowNotifications } from "../src/hub/notification-access";
import { enableWaterPermission } from "../src/water/alerts";

jest.mock("expo-sqlite", () => require("./finance-mocks.cjs").sqlite());
jest.mock("expo-crypto", () => ({ randomUUID: () => require("node:crypto").randomUUID() }));
jest.mock("expo-notifications", () => ({
  ...require("./finance-mocks.cjs").notifications(),
  requestPermissionsAsync: jest.fn(),
}));

let open: jest.SpyInstance;
let now = 0;
/** What Expo reports on Android, after `ms` with its question on screen. */
const answer = (granted: boolean, canAskAgain: boolean, ms: number) =>
  jest.fn(async () => {
    now += ms;
    return { granted, canAskAgain };
  });

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Date, "now").mockImplementation(() => now);
  open = jest.spyOn(Linking, "openSettings").mockResolvedValue();
});
afterEach(() => jest.restoreAllMocks());

test("allowing needs nothing more", async () => {
  await expect(askPermission(answer(true, true, 2000))).resolves.toBe(true);
  expect(open).not.toHaveBeenCalled();
});

test("a question closed with Back stays askable, though Expo says it is final", async () => {
  const request = answer(false, false, 1500);
  await expect(askPermission(request)).resolves.toBe(false);
  await askPermission(request);
  expect(request).toHaveBeenCalledTimes(2);
  expect(open).not.toHaveBeenCalled();
});

test("refusing once leaves Settings alone, even when it was quick", async () => {
  await askPermission(answer(false, true, 100));
  expect(open).not.toHaveBeenCalled();
});

test("once Android stops asking, the next try opens Settings", async () => {
  // The second refusal itself is an answer, so nothing opens on top of it.
  await askPermission(answer(false, false, 1500));
  expect(open).not.toHaveBeenCalled();
  await askPermission(answer(false, false, 60));
  expect(open).toHaveBeenCalledTimes(1);
});

test.each([
  ["reminders", allowNotifications],
  ["water", enableWaterPermission],
])("%s ask for notifications again after a dismissal", async (_, ask) => {
  jest.mocked(N.getPermissionsAsync).mockResolvedValue({ granted: false, canAskAgain: false } as never);
  const request = jest.mocked(N.requestPermissionsAsync);
  request.mockImplementation(answer(false, false, 1500) as never);
  await ask();
  expect(request).toHaveBeenCalledTimes(1);
  expect(open).not.toHaveBeenCalled();
  request.mockImplementation(answer(false, false, 60) as never);
  await ask();
  expect(open).toHaveBeenCalledTimes(1);
});
