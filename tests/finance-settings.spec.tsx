import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { useLocalSearchParams } from "expo-router";
import { initialize, useHub, write } from "../src/hub/storage";
import { FinanceScreen } from "../src/expenses/shell";
import { FinanceSettings } from "../src/expenses/settings/screen";
import { EntryRoute } from "../src/expenses/routes";
import { archiveAccount } from "../src/expenses/actions";
import { financeView } from "../src/expenses/ledger";
import { dayKey } from "../src/reminders/model";
import { usePopupStore } from "../src/hub/popup-store";
import { account, confirmPopup, entry, press, resetFinance } from "./finance-helpers";

jest.mock("expo-sqlite", () => require("./finance-mocks.cjs").sqlite());
jest.mock("expo-sqlite/kv-store", () => require("./finance-mocks.cjs").kv());
jest.mock("expo-notifications", () => require("./finance-mocks.cjs").notifications());
jest.mock("expo-router", () => require("./finance-mocks.cjs").router());
jest.mock("expo-crypto", () => require("./finance-mocks.cjs").crypto());
jest.mock("@react-native-community/datetimepicker", () => () => null);

const prefs = () => financeView(useHub.getState().rows).prefs;
beforeAll(initialize);
beforeEach(async () => {
  jest.mocked(useLocalSearchParams).mockReturnValue({});
  await resetFinance();
});

test("changing currency to USD asks first, then reformats Overview", async () => {
  await write([entry({ type: "income", amount: 123450, account: "cash", category: "salary", date: dayKey(new Date()) })]);
  await render(<FinanceSettings />);
  await press(/^Currency, INR/);
  await fireEvent.press(screen.getByRole("radio", { name: /^USD/ }));
  expect(usePopupStore.getState().current?.title).toBe("Change currency to USD?");
  expect(prefs().currency).toBe("INR");
  await confirmPopup("Change currency to USD?");
  await waitFor(() => expect(prefs().currency).toBe("USD"));
  await fireEvent.press(screen.getByRole("radio", { name: /^International grouping/ }));
  await waitFor(() => expect(prefs().grouping).toBe("international"));
  await screen.unmount();
  await render(<FinanceScreen />);
  expect((await screen.findAllByText("$1,234.50")).length).toBeGreaterThan(0);
});

test("month start 25 changes This month totals", async () => {
  const d = new Date();
  // Spending on the 26th of the previous month belongs to a month starting on the 25th.
  const prev = dayKey(new Date(d.getFullYear(), d.getMonth() - 1, 26, 12));
  await write([entry({ type: "expense", amount: 40_00, account: "cash", category: "food", date: prev })]);
  // On or after the 25th, This month starts on the 25th of this month and leaves it out.
  const before = new Date().getDate() >= 25;
  await render(<FinanceScreen />);
  expect(screen.queryAllByText("₹40.00").length).toBe(0);
  await screen.unmount();
  await render(<FinanceSettings />);
  await press(/^Financial month starts on/);
  await press("Day 25");
  await waitFor(() => expect(prefs().monthStart).toBe(25));
  await screen.unmount();
  await render(<FinanceScreen />);
  // Before the 25th, This month runs from the 25th of last month and includes the entry.
  if (!before) expect(screen.getAllByText("₹40.00").length).toBeGreaterThan(0);
  else expect(screen.queryAllByText("₹40.00").length).toBe(0);
});

test("default account preselects; archiving it falls back to the first visible account", async () => {
  await write([account("bank", "Bank", "bank"), account("upi", "UPI wallet", "upi", 0, { order: 2 })]);
  await render(<FinanceSettings />);
  await press(/^Default account, Cash/);
  await fireEvent.press(screen.getByRole("radio", { name: "UPI wallet" }));
  await waitFor(() => expect(prefs().defaultAccount).toBe("upi"));
  await screen.unmount();
  await render(<EntryRoute />);
  expect(screen.getByRole("button", { name: "Paid from: UPI wallet", selected: true })).toBeTruthy();
  await screen.unmount();
  await archiveAccount("upi");
  await render(<EntryRoute />);
  expect(screen.getByRole("button", { name: "Paid from: Cash", selected: true })).toBeTruthy();
});
