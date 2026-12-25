import React from "react";
import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { router } from "expo-router";
import { formatDate } from "../src/hub/format-date";
import { useHub } from "../src/hub/storage";
import { usePopupStore } from "../src/hub/popup-store";
import * as ui from "../src/hub/ui";
import type { Row } from "../src/hub/backup";
import { dayKey } from "../src/reminders/model";
import { OverviewUsage, UsagePanel, WeeklyUsage } from "../src/wellbeing/reports-panels";
import { LimitsPanel } from "../src/wellbeing/limits-panel";
import { WellbeingScreen } from "../src/wellbeing/screen";
import { useWellbeingUsage } from "../src/wellbeing/usage-context";
import type { UsageDay } from "../src/wellbeing/usage";

jest.mock("../src/wellbeing/usage-context", () => ({
  useWellbeingUsage: jest.fn(),
}));
jest.mock("expo-router", () => ({
  usePreventRemove: jest.fn(() => () => {}),
  router: { push: jest.fn(), setParams: jest.fn() },
  useLocalSearchParams: () => ({}),
}));
jest.mock("expo-crypto", () => ({
  randomUUID: () => require("node:crypto").randomUUID(),
}));
jest.mock("../src/wellbeing/notification-access", () => ({
  requestWellbeingAlerts: jest.fn(),
}));
jest.mock("../src/hub/database", () => ({
  loadRecords: async () => mockRecords,
  saveRecords: async (incoming: Row[]) => {
    for (const row of incoming) {
      mockRecords = [
        ...mockRecords.filter((r) => r.kind !== row.kind || r.id !== row.id),
        row,
      ];
    }
  },
}));
let mockRecords: Row[] = [];
const today = dayKey(new Date());
const id = "10000000-aaaa-4000-8000-aaaaaaaaaaaa";
const day: UsageDay = {
  date: today,
  totalMs: 6000000,
  unlocks: 10,
  matchedTotalMs: null,
  coverageEnd: Date.now(),
  coverage: "complete",
  apps: ["Reader", "Games", "Maps", "Video"].map((label, i) => ({
    label,
    packageName: "demo." + label,
    category: "News",
    launches: i + 1,
    durationMs: (4 - i) * 600000,
  })),
};
beforeEach(() => {
  jest.clearAllMocks();
  mockRecords = [];
  useHub.setState({ rows: [], ready: true });
  jest.mocked(useWellbeingUsage).mockReturnValue({
    days: [day],
    loading: false,
    error: null,
    refresh: jest.fn(),
    status: {
      supported: true,
      granted: true,
      enabled: true,
      locked: false,
      notificationsGranted: true,
      lastRefresh: Date.now(),
    },
  });
});

test("Start focus uses the same in-place navigation as the Focus tab", async () => {
  await render(<WellbeingScreen />);
  await fireEvent.press(screen.getByRole("tab", { name: "Focus" }));
  const setParams = jest.mocked(router.setParams);
  const tabParams = setParams.mock.lastCall?.[0];
  expect(tabParams).toMatchObject({ section: "focus" });

  setParams.mockClear();
  await fireEvent.press(screen.getByRole("button", { name: "Start focus" }));
  expect(setParams).toHaveBeenCalledWith(tabParams);
  expect(router.push).not.toHaveBeenCalled();
});

test("overview opens app details and daily budgets in place", async () => {
  await render(<WellbeingScreen />);
  await fireEvent.press(screen.getByRole("button", { name: "Maps · 20 min" }));
  expect(router.setParams).toHaveBeenCalledWith(
    expect.objectContaining({ section: "usage", period: "today", app: "demo.Maps" }),
  );
  await fireEvent.press(screen.getByRole("button", { name: "Set a daily budget" }));
  expect(router.setParams).toHaveBeenLastCalledWith(
    expect.objectContaining({ section: "goals", app: "" }),
  );
  expect(router.push).not.toHaveBeenCalled();
});

test("limit drafts stay with their tab and period", async () => {
  await render(<LimitsPanel />);
  await fireEvent.press(screen.getByRole("button", { name: "Add daily limit" }));
  await fireEvent.changeText(screen.getByLabelText("Daily limit in minutes"), "17");
  await fireEvent.press(screen.getByRole("tab", { name: "Groups" }));
  expect(screen.queryByLabelText("Daily limit in minutes")).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: "New group" }));
  await fireEvent.press(screen.getByRole("tab", { name: "Limits" }));
  expect(screen.queryByLabelText("Group name")).toBeNull();
  await fireEvent.press(screen.getByRole("radio", { name: "Weekly" }));
  expect(screen.queryByLabelText("Daily limit in minutes")).toBeNull();
  await fireEvent.press(screen.getByRole("radio", { name: "Daily" }));
  expect(screen.getByDisplayValue("17")).toBeTruthy();
});

test("missing measurements distinguish loading, denied access and refresh failure", async () => {
  const usage = jest.mocked(useWellbeingUsage);
  const empty = { ...usage(), days: [] };
  usage.mockReturnValue({ ...empty, loading: true });
  const view = await render(<OverviewUsage />);
  expect(screen.getByText("Loading usage history")).toBeTruthy();
  usage.mockReturnValue({ ...empty, status: { ...empty.status!, granted: false } });
  await view.rerender(<OverviewUsage />);
  expect(screen.getByText("Usage Access is off")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Tracking settings" })).toBeTruthy();
  usage.mockReturnValue({ ...empty, error: "Refresh failed" });
  await view.rerender(<OverviewUsage />);
  await fireEvent.press(screen.getByRole("button", { name: "Retry" }));
  expect(empty.refresh).toHaveBeenCalledTimes(1);
});

test("overview links remaining allowance and the top three observed apps", async () => {
  useHub.setState({
    rows: [
      {
        id,
        kind: "wellbeing.goal",
        deleted: false,
        updated: 1,
        value: { id, period: "daily", startDate: today, minutes: 120 },
      },
    ],
  });
  await render(<OverviewUsage />);
  expect(
    screen.getByRole("button", { name: "20 min remaining of 2 h" }),
  ).toBeTruthy();
  expect(screen.queryByRole("button", { name: /^Video ·/ })).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: "Maps · 20 min" }));
  expect(router.push).toHaveBeenCalledWith({
    pathname: "/wellbeing",
    params: { section: "usage", period: "today", app: "demo.Maps" },
  });
});

test("selecting an app exposes its trend, foreground-entry estimate and limit link", async () => {
  await render(<UsagePanel />);
  // One day has one app list, with each app's share in it.
  expect(screen.getAllByRole("button", { name: /^Reader/ })).toHaveLength(1);
  expect(screen.queryByText("Screen time by app")).toBeNull();
  await fireEvent.press(
    screen.getByRole("button", { name: /^Reader · 40 min, \d+% of app time$/ }),
  );
  expect(screen.getByText("Seven-day usage trend")).toBeTruthy();
  expect(
    screen.getByText("40 min · 1 estimated foreground entry"),
  ).toBeTruthy();
  await fireEvent.press(screen.getByRole("button", { name: "Set app limit" }));
  expect(router.push).toHaveBeenCalledWith({
    pathname: "/wellbeing",
    params: { section: "limits", target: "demo.Reader", targetKind: "app" },
  });
});

test("weekly Insights displays measured screen time and keeps unobserved days distinct", async () => {
  const sunday = new Date(2026, 10, 29, 12);
  const clock = jest.spyOn(ui, "useNow").mockReturnValue(sunday);
  const date = dayKey(sunday);
  const usage = jest.mocked(useWellbeingUsage);
  usage.mockReturnValue({
    ...usage(),
    days: [{ ...day, date, coverageEnd: sunday.getTime() }],
  });
  try {
    await render(<WeeklyUsage />);
    const measuredLabel = `${formatDate(date)} · 1 h 40 min`;
    const measuredDay = screen.getByRole("button", { name: measuredLabel });
    expect(screen.getAllByRole("button", { name: / · Unavailable$/ })).toHaveLength(6);
    await fireEvent.press(measuredDay);
    expect(screen.getByText(measuredLabel)).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "View usage" }));
    expect(router.push).toHaveBeenCalledWith({
      pathname: "/wellbeing",
      params: { section: "usage" },
    });
  } finally {
    clock.mockRestore();
  }
});

test("week and month chart selection use the selected day's records and app-time shares", async () => {
  const now = new Date(2026, 10, 29, 12);
  const clock = jest.spyOn(ui, "useNow").mockReturnValue(now);
  const usage = jest.mocked(useWellbeingUsage);
  const current = "2026-11-29";
  const previous = "2026-11-28";
  usage.mockReturnValue({
    ...usage(),
    days: [
      { ...day, date: current },
      { ...day, date: previous, totalMs: 15 * 60000, coverage: "partial",
        apps: day.apps.slice(1, 3).map((app, index) => ({ ...app, durationMs: (20 - index * 10) * 60000 })) },
    ],
  });
  const choose = async (name: string) => fireEvent.press(screen.getByRole("radio", { name }));
  try {
    await render(<UsagePanel />);
    await choose("This week");
    await fireEvent.press(screen.getByRole("button", { name: formatDate(previous) + " · 15 min · partial" }));
    expect(screen.getByText("Partial foreground app time")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Games, 20 min, 67% of app time" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Reader,.*of app time$/ })).toBeNull();
    await choose("This month");
    expect(screen.getByRole("button", { name: "Reader, 40 min, 40% of app time" })).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: formatDate("2026-11-01") + " · Unavailable" }));
    expect(screen.getByText("No usage measurements for this date.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Reader,.*of app time$/ })).toBeNull();
  } finally {
    clock.mockRestore();
  }
});

test("a reached limit extends only after confirmation and only once today", async () => {
  mockRecords = [
    {
      kind: "wellbeing.limit",
      id,
      updated: 0,
      deleted: false,
      value: {
        id,
        targetKind: "app",
        minutes: 40,
        enabled: true,
        warnAt80: false,
        period: "daily",
        graceMinutes: 0,
        dayOverrides: [],
      },
    },
    {
      kind: "wellbeing.binding",
      id,
      updated: 0,
      deleted: false,
      value: {
        ruleId: id,
        target: "demo.Reader",
        label: "Reader",
        extendedDate: null,
      },
    },
  ];
  useHub.setState({ rows: mockRecords });
  await render(<LimitsPanel />);
  await fireEvent.press(
    screen.getByRole("button", { name: "Extend by 10 minutes" }),
  );
  let extension = usePopupStore.getState().current;
  expect(extension?.title).toBe("Add 10 minutes?");
  usePopupStore.getState().complete(false);
  expect(screen.getByText("Daily limit reached")).toBeTruthy();
  await fireEvent.press(
    screen.getByRole("button", { name: "Extend by 10 minutes" }),
  );
  extension = usePopupStore.getState().current;
  await extension?.onConfirm?.();
  usePopupStore.getState().complete(true);
  await waitFor(() =>
    expect(
      screen.getByText("Today's 10-minute extension is active."),
    ).toBeTruthy(),
  );
  expect(
    screen.queryByRole("button", { name: "Extend by 10 minutes" }),
  ).toBeNull();
  expect(screen.getByText("40 min of 50 min used")).toBeTruthy();

  const press = async (name: string) =>
    fireEvent.press(screen.getByRole("button", { name }));
  await press("Edit limit");
  await press("Category");
  await press("Save limit");
  await press("Choose target");
  await press("News");
  await fireEvent.changeText(screen.getByLabelText("Grace minutes before the 80% warning"), "2");
  await fireEvent.changeText(screen.getByLabelText("Mon allowance in minutes"), "30");
  await press("Save limit");
  await waitFor(() => expect(screen.getByText("Today's 10-minute extension is active.")).toBeTruthy());
  expect(screen.queryByRole("button", { name: "Extend by 10 minutes" })).toBeNull();
  expect(mockRecords.find(row => row.kind === "wellbeing.limit")?.value).toMatchObject({
    graceMinutes: 2, dayOverrides: [{ dayOfWeek: 1, minutes: 30 }],
  });
});
