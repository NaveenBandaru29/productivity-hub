import { ExpenseInsights } from "../src/expenses/report";
import { weeklyMetrics } from "../src/insights/metrics";
import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { router, useLocalSearchParams } from "expo-router";
import { initialize, useHub, write } from "../src/hub/storage";
import { FinanceScreen } from "../src/expenses/shell";
import { financeView } from "../src/expenses/ledger";
import { periodRange } from "../src/expenses/periods";
import { dayKey, shiftDay } from "../src/reminders/model";
import { entry, press, resetFinance } from "./finance-helpers";

jest.mock("expo-sqlite", () => require("./finance-mocks.cjs").sqlite());
jest.mock("expo-sqlite/kv-store", () => require("./finance-mocks.cjs").kv());
jest.mock("expo-notifications", () => require("./finance-mocks.cjs").notifications());
jest.mock("expo-router", () => require("./finance-mocks.cjs").router());
jest.mock("expo-crypto", () => require("./finance-mocks.cjs").crypto());
jest.mock("@react-native-community/datetimepicker", () => () => null);

const today = dayKey(new Date());
const prefs = { weekStart: 1, monthStart: 1 };
const lastMonth = periodRange("lastMonth", today, prefs).from;
beforeAll(initialize);
beforeEach(async () => {
  jest.mocked(useLocalSearchParams).mockReturnValue({});
  jest.mocked(router.push).mockClear();
  await resetFinance();
});

test("empty hub asks for the first transaction", async () => {
  await render(<FinanceScreen />);
  expect(screen.getByText("Add your first transaction")).toBeTruthy();
  await fireEvent.press(screen.getAllByRole("button", { name: "Add transaction" })[0]);
  expect(router.push).toHaveBeenCalledWith({ pathname: "/expenses/entry", params: {} });
});

test("period chips change totals, eye toggle masks and persists, donut opens history", async () => {
  await write([
    entry({ type: "expense", amount: 300_00, account: "cash", category: "food", date: today }),
    entry({ type: "income", amount: 1000_00, account: "cash", category: "salary", date: today }),
    entry({ type: "expense", amount: 70_00, account: "cash", category: "travel", date: lastMonth }),
  ]);
  await render(<FinanceScreen />);
  // This month: income 1000, expense 300, net +700, savings 70%.
  expect(screen.getAllByText("₹1,000.00").length).toBeGreaterThan(0);
  expect(screen.getAllByText("+₹700.00").length).toBeGreaterThan(0);
  expect(screen.getByText("70%")).toBeTruthy();
  await press("Last month");
  expect(screen.getAllByText("-₹70.00").length).toBeGreaterThan(0);
  expect(screen.getByText("—")).toBeTruthy();
  await press("This month");
  // Tapping a category in the donut legend opens filtered history.
  await press(/^Food, ₹300.00/);
  const month = periodRange("month", today, prefs);
  expect(router.push).toHaveBeenCalledWith({
    pathname: "/expenses",
    params: { section: "transactions", category: "food", from: month.from, through: month.through },
  });
  await press("Hide amounts");
  await waitFor(() => expect(financeView(useHub.getState().rows).prefs.hideAmounts).toBe(true));
  const input = { rows: useHub.getState().rows, today, usage: [] };
  expect(weeklyMetrics.expenses.format(300_00, input)).toBe("••••");
  expect(screen.queryByText("₹1,000.00")).toBeNull();
  expect(screen.getAllByText("••••").length).toBeGreaterThan(3);
  await screen.unmount();
  await render(<FinanceScreen />);
  expect(screen.queryByText("+₹700.00")).toBeNull();
  await press("Show amounts");
  await waitFor(() => expect(screen.getAllByText("+₹700.00").length).toBeGreaterThan(0));
});

test("scheduled entries stay out of the total balance", async () => {
  await write([
    entry({ type: "income", amount: 50_00, account: "cash", category: "salary", date: today }),
    entry({ type: "expense", amount: 20_00, account: "cash", category: "food", date: shiftDay(today, 3) }),
  ]);
  await render(<FinanceScreen />);
  // Total balance header shows only today's money.
  expect(screen.getAllByText("₹50.00").length).toBeGreaterThan(0);
});

test("weekly spending includes every category in the ring and its percentages", async () => {
  const categories = ["food", "travel", "bills", "home", "health", "shopping"];
  await write(categories.map((category) =>
    entry({ type: "expense", amount: 100_00, account: "cash", category, date: today }),
  ));
  await render(<ExpenseInsights />);
  expect(screen.getAllByText("₹600.00", { includeHiddenElements: true })).toHaveLength(2);
  expect(screen.getByRole("button", { name: /^Food, ₹100.00, 16.7%/ })).toBeTruthy();
});

test("the remaining category in Overview can be opened from the chart", async () => {
  const categories = ["food", "travel", "bills", "home", "health", "shopping"];
  await write(categories.map((category, i) =>
    entry({ type: "expense", amount: (6 - i) * 100, account: "cash", category, date: today }),
  ));
  await render(<FinanceScreen />);
  await press(/^Other categories,/);
  await press(/^Shopping, ₹1.00/);
  expect(router.push).toHaveBeenCalledWith({
    pathname: "/expenses",
    params: expect.objectContaining({ section: "transactions", category: "shopping" }),
  });
});
