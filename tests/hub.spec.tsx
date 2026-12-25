import { ExpenseScreen } from "../src/expenses/screen";
import {convertLegacy} from "../src/notes/document";
import React from "react";
import {duplicateNote,persistNote,setNoteReminder,moveNote,linkedReminders} from "../src/notes/actions";
import {blankNote,notesIn} from "../src/notes/model";
import { formatDate } from "../src/hub/format-date";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { act, render, screen, fireEvent, waitFor, within } from "@testing-library/react-native";
import * as N from "expo-notifications";
import { router, useLocalSearchParams } from "expo-router";
import { EntryRoute } from "../src/expenses/routes";
import {
  initialize,
  write,
  restore,
  useHub,
  setSetting,
} from "../src/hub/storage";
import { seriesRow, selectReminders, eventRow } from "../src/reminders/records";
import { encodeBackup } from "../src/hub/backup";
import {
  offerNotificationPermission,
  reconcile,
  requestAlerts,
  handleResponse,
} from "../src/hub/notifications";
import {
  emptyEvent,
  dayKey,
  shiftDay,
  Series,
  itemAt,
} from "../src/reminders/model";
import { saveReminder } from "../src/reminders/actions";
import { CalendarScreen } from "../src/reminders/screens";
import { reconcileWaterAlerts } from "../src/water/alerts";
import { WaterScreen } from "../src/water/screen";
import { summarizeWater } from "../src/water/model";
import Home from "../app/(tabs)/index";
import Insights from "../app/(tabs)/insights";
import { OverlayHost } from "../src/hub/overlay";
import { BackHandler, Linking, Platform } from "react-native";
import Apps from "../app/(tabs)/apps";
import Settings from "../app/(tabs)/settings";
import { DashboardSettings } from "../src/hub/settings-dashboard";
import { AppearancePanel } from "../src/hub/appearance";
import { settings } from "../src/hub/storage";
import { offerExactAlarms, syncExactAlarms } from "../src/hub/exact-alarms";
import { usePopupStore } from "../src/hub/popup-store";
import { Editor } from "../src/reminders/editor";
import { recordSchema, type Row } from "../src/hub/backup";
import { nativeLimitPolicy } from "../src/wellbeing/limits";
import { handleResponse as handleModuleResponse } from "../src/hub/module-notifications";

jest.mock("expo-sqlite", () => {
  const db = new (
    process.getBuiltinModule("node:sqlite") as typeof import("node:sqlite")
  ).DatabaseSync(":memory:");
  const tx = {
    getFirstAsync: async (sql: string, ...args: string[]) =>
      db.prepare(sql).get(...args),
    runAsync: async (sql: string, ...args: string[]) =>
      db.prepare(sql).run(...args),
  };
  return {
    openDatabaseAsync: async () => ({
      execAsync: async (sql: string) => db.exec(sql),
      getAllAsync: async (sql: string) => db.prepare(sql).all(),
      withExclusiveTransactionAsync: async (
        fn: (t: typeof tx) => Promise<void>,
      ) => {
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
jest.mock("expo-sqlite/kv-store", () => {
  const devicePreferences = new Map<string, string>();
  return {
    __esModule: true,
    default: {
      getItemAsync: async (key: string) => devicePreferences.get(key) ?? null,
      setItemAsync: async (key: string, value: string) => {
        devicePreferences.set(key, value);
      },
      reset: () => devicePreferences.clear(),
    },
  };
});
jest.mock("expo-notifications", () => ({
  setNotificationHandler: jest.fn(),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  getExactAlarmPermissionsAsync: jest.fn(),
  requestExactAlarmPermissionsAsync: jest.fn(),
  setNotificationCategoryAsync: jest.fn(),
  setNotificationChannelAsync: jest.fn(),
  getAllScheduledNotificationsAsync: jest.fn(),
  scheduleNotificationAsync: jest.fn(),
  cancelScheduledNotificationAsync: jest.fn(),
  getPresentedNotificationsAsync: jest.fn(async () => []),
  dismissNotificationAsync: jest.fn(),
  SchedulableTriggerInputTypes: { DATE: "date", DAILY: "daily" },
  AndroidImportance: { HIGH: 4 },
}));
jest.mock("expo-router", () => ({
  usePreventRemove: jest.fn(() => () => {}),
  router: {
    push: jest.fn(),
    back: jest.fn(),
    replace: jest.fn(),
    setParams: jest.fn(),
    canGoBack: () => true,
  },
  useLocalSearchParams: jest.fn(() => ({})),
}));
jest.mock("expo-crypto", () => ({
  randomUUID: () => require("node:crypto").randomUUID(),
}));
jest.mock("@react-native-community/datetimepicker", () => () => null);
const title = "Pay electricity bill",
  id = "a014058d-31b3-4893-b28a-184b4190f308";
const today = dayKey(new Date()),
  future = shiftDay(today, 14);
const series: Series = {
  id,
  details: {
    date: future,
    title,
    time: "09:00",
    note: "",
    list: null,
    star: false,
  },
  end: null,
  rule: { kind: "once" },
};
beforeAll(initialize);
test("notebook reminder and trash changes persist through restart and stale backup import", async () => {
  const noteId="ce9a7251-c598-44f0-b77c-23881c4d99e4";
  const get=()=>useHub.getState().rows;
  await persistNote(noteId,blankNote(),{title:"Travel journal",labels:["trip"]});
  await setNoteReminder(noteId,{date:future,time:"14:15"});
  expect(linkedReminders(get()).get(noteId)?.time).toBe("14:15");
  const backup=encodeBackup(get());
  await moveNote(noteId,"archive");await moveNote(noteId,"trash");await moveNote(noteId,"restore");
  expect(notesIn(get()).find(r=>r.id===noteId)?.value.state).toBe("archive");
  expect(linkedReminders(get()).has(noteId)).toBe(false);
  await moveNote(noteId,"trash");await moveNote(noteId,"erase");
  await restore(backup);await restore(backup);await initialize();
  const tombstone=get().find(r=>r.kind==="notes.note" && r.id===noteId);
  expect(tombstone).toMatchObject({deleted:true,value:{title:"",body:blankNote().body,labels:[]}});
  expect(linkedReminders(get()).has(noteId)).toBe(false);
});
test("editing and trashing a note reconcile its Android reminder without duplicate alerts", async () => {
  const noteId = "50fc7e03-7cd4-4e83-bad0-c011149df968";
  const schedule = jest.mocked(N.scheduleNotificationAsync);
  const pending = jest.mocked(N.getAllScheduledNotificationsAsync);
  const cancel = jest.mocked(N.cancelScheduledNotificationAsync);
  const nowAt = (time: string) => new Date(future + "T" + time);

  await persistNote(noteId, blankNote(), { title: "Review the journal" });
  await setNoteReminder(noteId, { date: future, time: "09:10" });
  await reconcile();

  const first = schedule.mock.calls[0][0];
  expect(first).toMatchObject({
    content: { title: "Review the journal", data: { series: noteId, module: "reminders" } },
    trigger: { channelId: "reminders", date: nowAt("09:10") },
  });
  // The native API returns normalized triggers. Reconciliation uses identifier and content.
  const nativeEntry = (request: N.NotificationRequestInput) => ({
    identifier: request.identifier!,
    content: request.content,
    trigger: null,
  }) as N.NotificationRequest;
  pending.mockResolvedValue([nativeEntry(first)]);
  schedule.mockClear();
  await reconcile();
  expect(schedule).not.toHaveBeenCalled();

  await setNoteReminder(noteId, { date: future, time: "16:20" });
  await reconcile();
  expect(cancel).toHaveBeenCalledWith(first.identifier);
  expect(schedule).toHaveBeenCalledTimes(1);
  const updated = schedule.mock.calls[0][0];
  expect(updated).toMatchObject({
    identifier: first.identifier,
    trigger: { date: nowAt("16:20") },
  });

  pending.mockResolvedValue([nativeEntry(updated)]);
  schedule.mockClear();
  cancel.mockClear();
  await moveNote(noteId, "trash");
  await reconcile();
  expect(cancel).toHaveBeenCalledWith(updated.identifier);
  expect(schedule).not.toHaveBeenCalled();
});

test("Water launches from Apps, logs drinks, saves a goal and keeps deletions after repeated restore", async () => {
  await render(<Apps />);
  await fireEvent.press(screen.getByRole("button", { name: "Water Intake Tracker" }));
  expect(router.push).toHaveBeenCalledWith("/water");
  await screen.unmount();
  await render(<WaterScreen />);
  // The week lives in Analytics only.
  expect(screen.queryByText("Last 7 days")).toBeNull();
  const press = (name: string) => fireEvent.press(screen.getByRole("button", { name }));
  await press("Log 250 mL");
  await press("Custom amount");
  await fireEvent.changeText(screen.getByLabelText("Drink amount (mL)"), "125");
  await press("Log drink");
  await press("Set daily goal");
  expect(screen.getByRole("button", { name: "Close daily goal" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Set daily goal" })).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText("Daily goal (mL)"), "500");
  await press("Save goal");
  expect(await screen.findByText(/125 mL to go/)).toBeTruthy();
  const snapshot = encodeBackup(useHub.getState().rows);
  await fireEvent.press(screen.getByRole("button", { name: /^Remove 125 mL at / }));
  const removal = usePopupStore.getState().current;
  expect(removal?.title).toBe("Remove this drink?");
  await removal?.onConfirm?.();
  usePopupStore.getState().complete(true);
  expect(await screen.findByText(/250 mL to go/)).toBeTruthy();
  await screen.unmount();
  useHub.setState({ rows: [] });
  await initialize();
  await restore(snapshot);
  await restore(snapshot);
  const result = summarizeWater(useHub.getState().rows, dayKey(new Date()));
  expect(result.todayMl).toBe(250);
  expect(result.drinks).toHaveLength(1);
  expect(result.goal).toBe(500);
});

test("Water history starts collapsed and keeps the expanded day when switching reports", async () => {
  const before = useHub.getState().rows;
  useHub.setState({ rows: [{
    kind: "water.drink", id: "history-entry", updated: 1, deleted: false,
    value: { day: today, time: "10:15", loggedAt: Date.now(), ml: 350 },
  }] });
  try {
    await render(<WaterScreen />);
    const tab = (name: string) => fireEvent.press(screen.getByRole("tab", { name }));
    const day = () => screen.getByRole("button", { name: formatDate(today) + ", 350 mL" });
    await tab("History");
    expect(day().props.accessibilityState.expanded).toBe(false);
    await fireEvent.press(day());
    expect(screen.getByLabelText(/^Remove 350 mL at /)).toBeTruthy();
    await tab("Analytics");
    await fireEvent.press(screen.getByRole("radio", { name: "Monthly" }));
    expect(screen.getByText("This month")).toBeTruthy();
    await tab("History");
    expect(day().props.accessibilityState.expanded).toBe(true);
    await fireEvent.press(day());
    expect(screen.queryByLabelText(/^Remove 350 mL at /)).toBeNull();
  } finally {
    await screen.unmount();
    useHub.setState({ rows: before });
  }
});
test("wellbeing backup keeps portable rules, preserves ties, and invalidates only changed device bindings", async () => {
  const ruleId = "05a574cb-2bf3-4414-9c16-c3dd0c252734";
  const limit: Row = {kind:"wellbeing.limit", id:ruleId, updated:0, deleted:false,
    value:{id:ruleId, targetKind:"app", minutes:30, enabled:true, warnAt80:true, period:"daily", graceMinutes:0, dayOverrides:[]}};
  const binding: Row = {kind:"wellbeing.binding", id:ruleId, updated:0, deleted:false,
    value:{ruleId, target:"private.example", label:"Private app", extendedDate:null, blockWhenReached:true}};
  await write([limit, binding]);
  const original = useHub.getState().rows.filter(row => row.id === ruleId);
  const exported = encodeBackup(original);
  expect(JSON.parse(exported).version).toBe(3);
  expect(exported).not.toContain("private.example");
  expect(exported).not.toContain("blockWhenReached");
  await restore(exported);
  expect(nativeLimitPolicy(useHub.getState().rows)).toContainEqual(expect.objectContaining({id:ruleId, minutes:30, blockWhenReached:true}));

  const newer = {...limit, value:{...limit.value, minutes:45}, updated: Math.max(...original.map(row => row.updated)) + 1};
  const otherDevice = encodeBackup([newer]);
  await restore(otherDevice);
  expect(nativeLimitPolicy(useHub.getState().rows).some(rule => rule.id === ruleId)).toBe(false);
  const first = useHub.getState().rows.filter(row => row.id === ruleId);
  await restore(otherDevice);
  await initialize();
  expect(useHub.getState().rows.filter(row => row.id === ruleId)).toEqual(first);
  expect(first.find(row => row.kind === "wellbeing.limit")).toEqual(newer);
  expect(recordSchema.safeParse({...limit, id:"mismatch"}).success).toBe(false);
  expect(() => restore(JSON.stringify({app:"minimal-productivity-hub",version:2,records:[binding]}))).toThrow();
  expect(() => restore(JSON.stringify({app:"minimal-productivity-hub",version:1,records:[limit]}))).toThrow();
  await restore(JSON.stringify({app:"minimal-productivity-hub",version:1,records:[]}));
});
test("wellbeing alert opens its own destination", async () => {
  await handleModuleResponse({actionIdentifier:"open",notification:{request:{content:{data:{module:"wellbeing",section:"focus"},title:"",body:""},identifier:"",trigger:{}} as any},date:Date.now(),trigger:{}} as unknown as N.NotificationResponse);
  expect(router.push).toHaveBeenCalledWith({pathname:"/wellbeing",params:{section:"focus"}});
});
beforeEach(() => {
  jest.clearAllMocks();
  usePopupStore.setState({ current: null, queue: [], busy: false, error: null });
  require("expo-sqlite/kv-store").default.reset();
  (N.getAllScheduledNotificationsAsync as jest.Mock).mockResolvedValue([]);
  (N.getPermissionsAsync as jest.Mock).mockResolvedValue({ granted: true });
});
test("SQLite restore merges by timestamp, retains ties and deletions, and survives reload", async () => {
  const initial = { ...seriesRow(series), updated: 10 };
  const unique = {
    ...seriesRow({ ...series, id: "f296d736-cdfd-4403-a34e-d3638c5a6c92" }),
    updated: 12,
  };
  const backup = encodeBackup([initial, unique]);
  await restore(backup);
  await write([
    seriesRow({
      ...series,
      details: { ...series.details, title: "Edited locally" },
    }),
  ]);
  const local = useHub.getState().rows.find((r) => r.id === id)!;
  await restore(encodeBackup([{ ...initial, updated: local.updated }]));
  expect(useHub.getState().rows.find((r) => r.id === id)).toEqual(local);
  await write([seriesRow(series, true)]);
  await restore(backup);
  const merged = useHub.getState().rows;
  await restore(backup);
  useHub.setState({ rows: [] });
  await initialize();
  expect(useHub.getState().rows).toEqual(merged);
  expect(merged.find((r) => r.id === id)?.deleted).toBe(true);
  expect(merged.some((r) => r.id === unique.id)).toBe(true);
});
/** Answers the popup on screen, the way its host would. */
async function answer(allow: boolean) {
  const popup = usePopupStore.getState().current;
  if (allow) await popup?.onConfirm?.();
  usePopupStore.getState().complete(allow);
}
const popupTitle = () => usePopupStore.getState().current?.title;

test("launch explains notifications before the system question, and asks only once", async () => {
  const denied = { granted: false, canAskAgain: true };
  (N.getPermissionsAsync as jest.Mock).mockResolvedValue(denied);
  (N.requestPermissionsAsync as jest.Mock).mockResolvedValue(denied);
  const launches = Promise.all([offerNotificationPermission(), offerNotificationPermission()]);
  await waitFor(() => expect(popupTitle()).toBe("Get your reminders"));
  expect(N.requestPermissionsAsync).not.toHaveBeenCalled();
  await answer(true);
  await launches;
  expect(N.requestPermissionsAsync).toHaveBeenCalledTimes(1);
  expect(popupTitle()).toBeUndefined();
  await offerNotificationPermission();
  expect(popupTitle()).toBeUndefined();
});

test("saving a reminder asks for notifications without waiting, and launch does not repeat it", async () => {
  const open = jest.spyOn(Linking, "openSettings").mockResolvedValue();
  const refused = { granted: false, canAskAgain: false };
  (N.getPermissionsAsync as jest.Mock).mockResolvedValue(refused);
  (N.requestPermissionsAsync as jest.Mock).mockResolvedValue(refused);
  // Resolves while the popup is still open, so the editor can close.
  await requestAlerts();
  await waitFor(() => expect(popupTitle()).toBe("Get your reminders"));
  await answer(true);
  // Android answers at once without showing its question, so Settings opens.
  expect(N.requestPermissionsAsync).toHaveBeenCalledTimes(1);
  expect(open).toHaveBeenCalledTimes(1);
  await offerNotificationPermission();
  expect(popupTitle()).toBeUndefined();
});

test("nothing is asked when notifications are already allowed", async () => {
  await offerNotificationPermission();
  await requestAlerts();
  await act(async () => {});
  expect(popupTitle()).toBeUndefined();
});

test("Android is asked once for on-time alerts, only when an alert could come late", async () => {
  const os = jest.replaceProperty(Platform, "OS", "android");
  const exact = (granted: boolean) =>
    (N.getExactAlarmPermissionsAsync as jest.Mock).mockResolvedValue({ granted });
  const waiting = [{ identifier: "water/09:00" }, { identifier: "reminders/a" }];
  const scheduled = N.getAllScheduledNotificationsAsync as jest.Mock;
  const cancelled = N.cancelScheduledNotificationAsync as jest.Mock;
  try {
    // Nothing waiting, or access already there: no question.
    exact(false);
    await offerExactAlarms();
    scheduled.mockResolvedValue(waiting);
    exact(true);
    await offerExactAlarms();
    expect(usePopupStore.getState().current).toBeNull();

    // Alerts scheduled without access are left alone until it changes.
    exact(false);
    await syncExactAlarms();
    expect(cancelled).not.toHaveBeenCalled();
    const offered = offerExactAlarms();
    await waitFor(() => expect(popupTitle()).toBe("Get reminders on time"));
    await answer(true);
    await offered;
    expect(N.requestExactAlarmPermissionsAsync).toHaveBeenCalledTimes(1);
    await offerExactAlarms();
    expect(usePopupStore.getState().current).toBeNull();

    // Allowing it, and withdrawing it, each clear every alert exactly once.
    exact(true);
    await syncExactAlarms();
    await syncExactAlarms();
    expect(cancelled.mock.calls.flat()).toEqual(["water/09:00", "reminders/a"]);
    exact(false);
    await syncExactAlarms();
    expect(cancelled).toHaveBeenCalledTimes(4);
  } finally {
    os.restore();
  }
});

test("Settings offers on-time reminders only while Android withholds them", async () => {
  const os = jest.replaceProperty(Platform, "OS", "android");
  try {
    (N.getExactAlarmPermissionsAsync as jest.Mock).mockResolvedValue({ granted: false });
    await render(<Settings />);
    await fireEvent.press(await screen.findByLabelText("On-time reminders, Off"));
    expect(N.requestExactAlarmPermissionsAsync).toHaveBeenCalledTimes(1);
    await screen.unmount();
    (N.getExactAlarmPermissionsAsync as jest.Mock).mockResolvedValue({ granted: true });
    await render(<Settings />);
    await act(async () => {});
    expect(screen.queryByLabelText("On-time reminders, Off")).toBeNull();
  } finally {
    os.restore();
  }
});

test("denial preserves the reminder, recovery schedules it once, completion cancels it", async () => {
  await write([seriesRow(series)]);
  usePopupStore.setState({ current: null, queue: [], busy: false, error: null });
  (N.getPermissionsAsync as jest.Mock).mockResolvedValue({
    granted: false,
    canAskAgain: false,
  });
  await requestAlerts();
  await waitFor(() => expect(popupTitle()).toBe("Get your reminders"));
  await answer(false);
  expect(N.scheduleNotificationAsync).not.toHaveBeenCalled();
  expect(
    selectReminders(useHub.getState().rows).series.some((s) => s.id === id),
  ).toBe(true);
  (N.getPermissionsAsync as jest.Mock).mockResolvedValue({ granted: true });
  await reconcile();
  const scheduled = (N.scheduleNotificationAsync as jest.Mock).mock.calls.map(
    (c) => c[0],
  );
  const target = scheduled.find((n) => n.content.data.series === id);
  expect(target).toBeDefined();
  (N.getAllScheduledNotificationsAsync as jest.Mock).mockResolvedValue(
    scheduled,
  );
  (N.scheduleNotificationAsync as jest.Mock).mockClear();
  // Its alert is showing by now, beside one that belongs to another tool.
  (N.getPresentedNotificationsAsync as jest.Mock).mockResolvedValue([
    { request: { ...target, content: { data: { ...target.content.data } } } },
    { request: { identifier: "water/1", content: { data: {} } } },
  ]);
  (N.getAllScheduledNotificationsAsync as jest.Mock).mockResolvedValue([]);
  jest.useFakeTimers({ now: target.trigger.date.getTime() + 1000, doNotFake: ["nextTick", "setImmediate", "queueMicrotask"] });
  await reconcile();
  jest.useRealTimers();
  expect(N.dismissNotificationAsync).not.toHaveBeenCalled();
  (N.getAllScheduledNotificationsAsync as jest.Mock).mockResolvedValue(scheduled);
  (N.scheduleNotificationAsync as jest.Mock).mockClear();
  await handleResponse({
    actionIdentifier: "complete",
    notification: { request: target },
  } as N.NotificationResponse);
  await reconcile();
  expect(N.dismissNotificationAsync).toHaveBeenCalledTimes(1);
  expect(N.dismissNotificationAsync).toHaveBeenCalledWith(target.identifier);
  (N.getPresentedNotificationsAsync as jest.Mock).mockResolvedValue([]);
  expect(N.cancelScheduledNotificationAsync).toHaveBeenCalledWith(
    target.identifier,
  );
  expect(
    [...selectReminders(useHub.getState().rows).events.values()].some(
      (e) => e.series === id && e.completed,
    ),
  ).toBe(true);
});
test("Home is today-only, Apps opens Reminders, calendar forwards the selected date to creation", async () => {
  await render(<Home />);
  expect(screen.getByText("Today's reminders")).toBeTruthy();
  expect(screen.queryByText(title)).toBeNull();
  await act(async () => {
    await setSetting({
      key: "dashboard",
      widgets: ["reminders.shortcuts"],
      hidden: [],
    });
  });
  expect(screen.queryByText("Today's reminders")).toBeNull();
  // Every shortcut is on the page, with no menu to open first.
  for (const [name, route] of [
    ["Log water", "/water"],
    ["New note", "/note"],
    ["Reminders", "/reminders"],
    ["Add reminder", { pathname: "/edit", params: { date: today } }],
    ["Start focus", { pathname: "/wellbeing", params: { section: "focus" } }],
  ] as const) {
    await fireEvent.press(screen.getByRole("button", { name }));
    expect(router.push).toHaveBeenLastCalledWith(route);
  }
  await screen.unmount();
  await render(<Apps />);
  await fireEvent.press(screen.getByText("Reminders"));
  expect(router.push).toHaveBeenCalledWith("/reminders");
  await screen.unmount();
  await render(<CalendarScreen />, { wrapper: GestureHandlerRootView });
  const monday = shiftDay(today, -((new Date().getDay() + 6) % 7)),
    friday = shiftDay(monday, 4);
  await fireEvent.press(screen.getByLabelText(formatDate(friday)));
  await fireEvent.press(screen.getByLabelText("Add reminder"));
  expect(router.push).toHaveBeenCalledWith({
    pathname: "/edit",
    params: { date: friday },
  });
  await screen.unmount();
  (require("expo-router").useLocalSearchParams as jest.Mock).mockReturnValue({
    date: friday,
  });
  await render(<Editor />);
  expect(screen.getByText(formatDate(friday))).toBeTruthy();
  expect(screen.getByLabelText("Title")).toBeTruthy();
});
test("on a phone the Insights card flies in the app's own overlay, and Back closes it", async () => {
  // A modal is a separate Android window, where positions measured on the
  // screen do not match, so with the overlay host mounted none is used.
  type BackListener = Parameters<typeof BackHandler.addEventListener>[1];
  const back: BackListener[] = [];
  const listen = jest
    .spyOn(BackHandler, "addEventListener")
    .mockImplementation((_, handler) => {
      back.push(handler);
      return { remove: () => back.splice(back.indexOf(handler), 1) };
    });
  try {
    await render(
      <>
        <Insights />
        <OverlayHost />
      </>,
    );
    await fireEvent.press(screen.getByRole("button", { name: /^Tasks done/ }));
    const dialog = await screen.findByLabelText("To-do report");
    expect(dialog).toBeTruthy();
    const around: string[] = [];
    for (let at: { type: unknown; parent: unknown } | null = dialog; at; at = at.parent as typeof at)
      around.push(String(at.type));
    expect(around.length).toBeGreaterThan(2);
    expect(around.join(" ")).not.toMatch(/Modal/);
    expect(back).toHaveLength(1);
    await act(async () => {
      expect(back[0]({} as Parameters<BackListener>[0])).toBe(true);
    });
    await waitFor(() => expect(screen.queryByLabelText("To-do report")).toBeNull());
    expect(back).toHaveLength(0);
    expect(
      screen.getByRole("button", { name: /^Tasks done/, expanded: false }),
    ).toBeTruthy();
  } finally {
    listen.mockRestore();
  }
});

test("Insights opens each tool's report in a popup and closes it again", async () => {
  await render(<Insights />);
  for (const label of [
    "Reminders done",
    "Events planned",
    "Tasks done",
    "Focused",
    "Screen time a day",
    "Water a day",
    "Steps a day",
    "Spending",
  ])
    expect(screen.getByRole("button", { name: new RegExp("^" + label) })).toBeTruthy();
  expect(screen.getByText("Daily rhythm")).toBeTruthy();
  // Eight rhythm rows of seven days. No report shows until one is opened.
  expect(screen.getAllByLabelText(/^\d{2}-[A-Z][a-z]{2}-\d{4}, /)).toHaveLength(56);
  expect(screen.queryByText("Reminder completions")).toBeNull();
  expect(screen.queryByText(/in detail$/)).toBeNull();

  const reminders = screen.getByRole("button", { name: /^Reminders done/ });
  await fireEvent.press(reminders);
  const dialog = await screen.findByLabelText("Reminders report");
  expect(within(dialog).getByText("Reminder completions")).toBeTruthy();
  expect(within(dialog).getByText("This week")).toBeTruthy();
  expect(within(dialog).getByText("Week before")).toBeTruthy();
  expect(within(dialog).getByText("Best day")).toBeTruthy();
  expect(within(dialog).getAllByLabelText(/, [0-9]+ completed$/)).toHaveLength(7);
  expect(
    screen.getByRole("button", { name: /^Reminders done/, expanded: true }),
  ).toBeTruthy();
  await fireEvent.press(within(dialog).getByLabelText("Open Reminders"));
  expect(router.push).toHaveBeenLastCalledWith("/reminders");
  await fireEvent.press(screen.getByLabelText("Close Reminders report"));
  await waitFor(() => expect(screen.queryByLabelText("Reminders report")).toBeNull());
  expect(
    screen.getByRole("button", { name: /^Reminders done/, expanded: false }),
  ).toBeTruthy();

  // A day in the rhythm grid opens its tool's report too.
  await fireEvent.press(screen.getAllByLabelText(/, not measured$/)[0]);
  const usage = await screen.findByLabelText("Digital Wellbeing report");
  expect(within(usage).getByText("Weekly screen time")).toBeTruthy();
  await fireEvent.press(within(usage).getByLabelText("View usage"));
  expect(router.push).toHaveBeenLastCalledWith({
    pathname: "/wellbeing",
    params: { section: "usage" },
  });
  await fireEvent.press(within(usage).getByText(/completed focus sessions? this week/));
  expect(router.push).toHaveBeenLastCalledWith({
    pathname: "/wellbeing",
    params: { section: "goals" },
  });
  await fireEvent.press(screen.getByLabelText("Close Digital Wellbeing report"));
  await waitFor(() => expect(screen.queryByLabelText("Digital Wellbeing report")).toBeNull());

  await fireEvent.press(screen.getByRole("button", { name: /^Water a day/ }));
  const water = await screen.findByLabelText("Water Tracker report");
  expect(within(water).getByText("Weekly hydration")).toBeTruthy();
  await fireEvent.press(within(water).getByLabelText("Open water tracker"));
  expect(router.push).toHaveBeenLastCalledWith("/water");
});

test("Apps switches layouts, remembers the grid after reload, and launches the same module", async () => {
  await render(<Apps />);
  const layoutGroup = screen.getByLabelText("App layout");
  expect(layoutGroup).toHaveProp("role", "group");
  expect(layoutGroup).not.toHaveProp("accessibilityRole");
  expect(
    screen.getByRole("button", { name: "Card view", selected: true }),
  ).toBeTruthy();
  expect(screen.getByText("Calendar and Daily Planner")).toBeTruthy();
  await fireEvent.press(screen.getByRole("button", { name: "App grid view" }));
  await screen.findByRole("button", { name: "App grid view", selected: true });
  expect(screen.getByText("Calendar")).toBeTruthy();
  expect(screen.getByText("Water Tracker")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Water Intake Tracker" })).toBeTruthy();
  expect(screen.queryByText("Log a drink and track your daily water intake.")).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: "Reminders" }));
  expect(router.push).toHaveBeenCalledWith("/reminders");
  await screen.unmount();
  useHub.setState({ rows: [] });
  await initialize();
  await render(<Apps />);
  expect(
    screen.getByRole("button", { name: "App grid view", selected: true }),
  ).toBeTruthy();
  await fireEvent.press(screen.getByRole("button", { name: "Card view" }));
  await screen.findByText("Log a drink and track your daily water intake.");
  expect(
    screen.getByRole("button", { name: "Card view", selected: true }),
  ).toBeTruthy();
});

test("series split preserves the previous completion and applies only future changes", async () => {
  const s = {
    ...series,
    details: { ...series.details, date: "2024-01-01" },
    rule: { kind: "daily" as const },
  };
  await write([
    seriesRow(s),
    eventRow({ ...emptyEvent(id, "2024-01-02"), completed: 123 }),
  ]);
  const item = itemAt(
    s,
    "2024-01-03",
    selectReminders(useHub.getState().rows).events,
  )!;
  await saveReminder(
    { ...item.details, title: "Updated" },
    s.rule,
    item,
    "future",
  );
  const d = selectReminders(useHub.getState().rows),
    previous = d.series.find((x) => x.id === id)!;
  expect(previous.end).toBe("2024-01-02");
  expect(itemAt(previous, "2024-01-02", d.events)?.event?.completed).toBe(123);
  expect(
    d.series.some(
      (x) => x.details.title === "Updated" && x.details.date === "2024-01-03",
    ),
  ).toBe(true);
});

test("selecting an accent repaints a mounted reminder form and persists after SQLite reload", async () => {
  function AppearanceAndEditor() {
    const appearance = settings(useHub((s) => s.rows)).appearance;
    return (
      <>
        <AppearancePanel appearance={appearance} />
        <Editor />
      </>
    );
  }
  await render(<AppearanceAndEditor />);
  await fireEvent.press(screen.getByRole("button", { name: "Custom accent color" }));
  await fireEvent.press(screen.getByRole("radio", { name: "Indigo accent" }));
  await screen.findByText("Indigo");
  expect(screen.getByRole("button", { name: "Save reminder" })).toHaveStyle({
    backgroundColor: "#5856D6",
  });
  await fireEvent.press(
    screen.getByRole("button", { name: "Custom accent color" }),
  );
  await fireEvent.changeText(
    screen.getByLabelText("Custom accent (#RRGGBB)"),
    "#F6C744",
  );
  await fireEvent.press(screen.getByRole("button", { name: "Apply color" }));
  await screen.findByText("#F6C744");
  await fireEvent.press(screen.getByRole("radio", { name: "Dark theme" }));
  await screen.findByRole("radio", { name: "Dark theme", checked: true });
  await screen.unmount();
  useHub.setState({ rows: [] });
  await initialize();
  await render(<Editor />);
  expect(screen.getByRole("button", { name: "Save reminder" })).toHaveStyle({
    backgroundColor: "#F6C744",
  });
});

test("group backups keep membership and tombstones through repeated restores", async () => {
  const groupId = "5aa574cb-2bf3-4414-9c16-c3dd0c252734";
  const group: Row = {kind: "wellbeing.limitGroup", id: groupId, updated: 1, deleted: false,
    value: {id: groupId, name: "Evenings", enabled: false, limitIds: [id]}};
  const backup = encodeBackup([group]);
  expect(JSON.parse(backup).records).toEqual([group]);
  expect(() => restore(JSON.stringify({...JSON.parse(backup), version: 2}))).toThrow();
  await restore(backup);
  await restore(encodeBackup([{ ...group, updated: 2, deleted: true }]));
  await restore(backup);
  await restore(backup);
  expect(useHub.getState().rows.filter(row => row.id === groupId)).toEqual([{...group, updated: 2, deleted: true}]);
});

test("an older v2 limit restores with daily defaults and no device target", async () => {
  const records = [{
    kind: "wellbeing.limit", id, updated: 1, deleted: false,
    value: { id, minutes: 25, targetKind: "app", enabled: true, warnAt80: false },
  }];
  await restore(JSON.stringify({ app: "minimal-productivity-hub", version: 2, records }));
  expect(useHub.getState().rows.find(row => row.kind === "wellbeing.limit" && row.id === id)?.value).toMatchObject({
    period: "daily", graceMinutes: 0, dayOverrides: [],
  });
  expect(useHub.getState().rows.some(row => row.kind === "wellbeing.binding" && row.id === id)).toBe(false);
});

test("hydration reminders retain matching times, remove obsolete times and open Water", async () => {
  const original = useHub.getState().rows;
  useHub.setState({rows:[{kind:"water.preferences",id:"settings",updated:1,deleted:false,value:{alerts:true,unit:"mL",times:["09:00","15:30"]}}]});
  const active = ["reminders/unrelated","water/09:00","water/11:00"].map(identifier => ({identifier})) as N.NotificationRequest[];
  const getActive=jest.mocked(N.getAllScheduledNotificationsAsync);
  const schedule=jest.mocked(N.scheduleNotificationAsync);
  const cancel=jest.mocked(N.cancelScheduledNotificationAsync);
  try {
    jest.mocked(N.getPermissionsAsync).mockResolvedValue({granted:true} as N.NotificationPermissionsStatus);
    getActive.mockResolvedValueOnce(active);
    schedule.mockClear();
    cancel.mockClear();
    await reconcileWaterAlerts();
    expect(cancel.mock.calls).toEqual([["water/11:00"]]);
    expect(schedule).toHaveBeenCalledTimes(1);
    expect(schedule).toHaveBeenCalledWith(expect.objectContaining({identifier:"water/15:30",trigger:expect.objectContaining({hour:15,minute:30,type:"daily"})}));
    getActive.mockResolvedValueOnce(["water/09:00","water/15:30"].map(identifier=>({identifier})) as N.NotificationRequest[]);
    await reconcileWaterAlerts();
    expect(schedule).toHaveBeenCalledTimes(1);
    await handleModuleResponse({
      actionIdentifier: "expo.modules.notifications.actions.DEFAULT",
      notification: { date: Date.now(), request: {
        identifier: "water/09:00", trigger: null,
        content: { title: "Time for water", threadIdentifier: null, categoryIdentifier: null, subtitle: null, body: null, data: { module:"water" }, sound: null },
      }},
    });
    expect(router.push).toHaveBeenCalledWith("/water");
  } finally {
    useHub.setState({rows:original});
  }
});

test("dashboard menu and shortcut switches preserve widget order across reload", async () => {
  const initial = settings(useHub.getState().rows).dashboard;
  function Dashboard() {
    const { dashboard } = settings(useHub((state) => state.rows));
    return <DashboardSettings dashboard={dashboard} />;
  }
  try {
    await setSetting(settings([]).dashboard);
    await render(<Dashboard />, { wrapper: GestureHandlerRootView });
    const press = (name: string) => fireEvent.press(screen.getByRole("button", { name }));
    await press("Today's reminders actions");
    expect(screen.getByRole("button", { name: "Move up" })).toBeDisabled();
    await press("Move down");
    await press("Add Water today");
    await screen.findByLabelText("Water today actions");
    await press("Water today actions");
    await press("Remove from Home");
    await screen.findByLabelText("Add Water today");
    await fireEvent.press(screen.getByRole("switch", { name: "Start focus" }));
    await screen.findByRole("switch", { name: "Start focus", checked: false });
    await screen.unmount();
    await initialize();
    expect(settings(useHub.getState().rows).dashboard).toEqual({
      key: "dashboard",
      widgets: ["reminders.shortcuts", "reminders.today"],
      hidden: ["wellbeing.focus"],
    });
  } finally {
    await setSetting(initial);
  }
});

test("month view tracks the selected day and refreshes its single dot on edits", async () => {
  const snapshot = useHub.getState().rows;
  const entry = { ...series, details: { ...series.details, date: today } };
  function update(entries: Series[]) {
    return act(async () => {
      useHub.setState({ rows: entries.map((s) => seriesRow(s)) });
    });
  }
  try {
    await update([entry, { ...entry, id: "e09d191e-78c8-4e14-a388-c184ceaeaf43" }]);
    await render(<CalendarScreen />, { wrapper: GestureHandlerRootView });
    await fireEvent.press(screen.getByLabelText("Show month view"));
    expect(screen.getAllByTestId("reminder-dot-" + today)).toHaveLength(1);
    const nearby = shiftDay(today, today.endsWith("-01") ? 1 : -1);
    await update([{ ...entry, details: { ...entry.details, date: nearby } }]);
    expect(screen.queryByTestId("reminder-dot-" + today)).toBeNull();
    await fireEvent.press(screen.getByLabelText(formatDate(nearby)));
    expect(screen.getByTestId("reminder-dot-" + nearby)).toBeTruthy();
    expect(screen.getByLabelText("Edit " + title)).toBeTruthy();
    await fireEvent.press(screen.getByLabelText("Show week view"));
    await fireEvent.press(screen.getByLabelText("Add reminder"));
    expect(router.push).toHaveBeenLastCalledWith({
      pathname: "/edit",
      params: { date: nearby },
    });
    await update([]);
    await fireEvent.press(screen.getByLabelText("Show month view"));
    expect(screen.queryByTestId("reminder-dot-" + nearby)).toBeNull();
    expect(screen.queryByLabelText("Edit " + title)).toBeNull();
  } finally {
    await screen.unmount();
    useHub.setState({ rows: snapshot });
  }
});

test("repeat controls keep the selected weekday and default monthly repeats to day one", async () => {
  const params = require("expo-router").useLocalSearchParams as jest.Mock;
  params.mockReturnValue({ date: "2026-12-18" });
  await render(<Editor />);
  const press = (name: string) => fireEvent.press(screen.getByRole("button", { name }));
  await press("Change repeat schedule");
  await press("Weekly");
  await press("Mon");
  for (const name of ["Fri", "Mon"]) {
    expect(screen.getByRole("button", { name, selected: true })).toBeTruthy();
  }
  await press("Monthly");
  expect(screen.getByRole("button", { name: "1", selected: true })).toBeTruthy();
  await press("31");
  expect(screen.getByRole("button", { name: "31", selected: true })).toBeTruthy();
});

test("copying a note reads the latest edit and leaves its reminder with the original", async () => {
  const id = "9e456534-dacf-4a56-9c7b-0c69239fb234";
  const source = blankNote();
  await persistNote(id, source, {title:"Trip", body:convertLegacy("Old"), color:"Rose", labels:["travel"]});
  await setNoteReminder(id, {date:future, time:"12:00"});
  const content = convertLegacy("# Items\n\n- [ ] Tickets\n- [x] **Shoes**");
  await persistNote(id, source, {body:content});
  const copy = await duplicateNote(id);
  const rows = () => useHub.getState().rows;
  const get = (key:string) => notesIn(rows()).find(n=>n.id===key)!.value;
  expect(copy).not.toBe(id);
  expect(get(copy)).toMatchObject({title:"Trip (copy)",body:content,color:"Rose",labels:["travel"]});
  expect(linkedReminders(rows()).has(id)).toBe(true);
  expect(linkedReminders(rows()).has(copy)).toBe(false);
  await persistNote(copy, get(copy), {body:convertLegacy("Changed"),color:"Lemon"});
  expect(get(id).body).toEqual(content);
  await moveNote(id,"trash");
  await expect(duplicateNote(id)).rejects.toThrow();
  expect(get(copy).state).toBe("active");
});

test("Finance saves, edits and deletes across SQLite reload and repeated restores", async () => {
  const press = (name: string | RegExp) =>
    fireEvent.press(screen.getByRole("button", { name }));
  await render(<Apps />);
  await press("Finance");
  expect(router.push).toHaveBeenLastCalledWith("/expenses");
  await screen.unmount();
  await render(<EntryRoute />);
  const amount = screen.getByLabelText("Amount (₹)");
  await fireEvent.changeText(amount, "100.05");
  await fireEvent.changeText(
    screen.getByLabelText("Description (optional)"),
    "Bus ticket",
  );
  await press("Travel");
  await press("Save expense");
  const entries = () =>
    useHub
      .getState()
      .rows.filter((r) => r.kind === "expenses.entry" && !r.deleted);
  await waitFor(() => expect(entries()).toHaveLength(1));
  await screen.unmount();
  const id = entries()[0].id;
  const snapshot = encodeBackup(useHub.getState().rows);
  expect(JSON.parse(snapshot).version).toBe(13);
  (useLocalSearchParams as jest.Mock).mockReturnValue({ id });
  await render(<EntryRoute />);
  expect(screen.getByLabelText("Amount (₹)").props.value).toBe("100.05");
  await fireEvent.changeText(screen.getByLabelText("Amount (₹)"), "55");
  await press("Save expense");
  await waitFor(() => expect(entries()[0].value).toMatchObject({ amount: 5500 }));
  await screen.unmount();
  (useLocalSearchParams as jest.Mock).mockReturnValue({});
  useHub.setState({ rows: [] });
  await initialize();
  // The older backup does not overwrite the newer local edit.
  await restore(snapshot);
  expect(entries()).toHaveLength(1);
  expect(entries()[0].value).toMatchObject({ amount: 5500, category: "travel", account: "cash" });
  (useLocalSearchParams as jest.Mock).mockReturnValue({ section: "transactions" });
  await render(<ExpenseScreen />);
  await screen.findByText("Bus ticket");
  await fireEvent(screen.getByRole("button", { name: /^Edit Bus ticket/ }), "longPress");
  await press("Delete");
  const popup = usePopupStore.getState().current;
  expect(popup?.title).toBe("Delete this transaction?");
  await act(async () => {
    await popup?.onConfirm?.();
    usePopupStore.getState().complete(true);
  });
  await screen.findByText("Add your first transaction");
  await screen.unmount();
  (useLocalSearchParams as jest.Mock).mockReturnValue({});
  await restore(snapshot);
  await restore(snapshot);
  expect(entries()).toHaveLength(0);
});
