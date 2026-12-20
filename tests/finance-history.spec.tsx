import { usePopupStore } from "../src/hub/popup-store";
import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { router, useLocalSearchParams } from "expo-router";
import { initialize, useHub, write } from "../src/hub/storage";
import { FinanceScreen } from "../src/expenses/shell";
import { financeView } from "../src/expenses/ledger";
import { dayKey, shiftDay } from "../src/reminders/model";
import { account, confirmPopup, entry, press, resetFinance } from "./finance-helpers";

jest.mock("expo-sqlite", () => require("./finance-mocks.cjs").sqlite());
jest.mock("expo-sqlite/kv-store", () => require("./finance-mocks.cjs").kv());
jest.mock("expo-notifications", () => require("./finance-mocks.cjs").notifications());
jest.mock("expo-router", () => require("./finance-mocks.cjs").router());
jest.mock("expo-crypto", () => require("./finance-mocks.cjs").crypto());
jest.mock("@react-native-community/datetimepicker", () => () => null);

const today = dayKey(new Date());
const yesterday = shiftDay(today, -1);
const params = jest.mocked(useLocalSearchParams);
beforeAll(initialize);
beforeEach(async () => {
  jest.mocked(router.push).mockClear();
  await resetFinance();
  await write([
    account("bank", "Bank", "bank", 0),
    entry({ type: "expense", amount: 250_00, account: "cash", category: "food", title: "Lunch", date: today }, "lunch"),
    entry({ type: "income", amount: 900_00, account: "bank", category: "salary", title: "Bonus", date: yesterday }, "bonus"),
    entry({ type: "transfer", amount: 100_00, account: "bank", toAccount: "cash", date: yesterday }, "move"),
  ]);
  params.mockReturnValue({ section: "transactions" });
});

test("daily and monthly views, search and clearing", async () => {
  await render(<FinanceScreen />);
  expect(screen.getByText("3 transactions")).toBeTruthy();
  expect(screen.getByRole("header", { name: new RegExp("^" + today.slice(8)) })).toBeTruthy();
  expect(screen.getByText(/^Bank → Cash/)).toBeTruthy();
  await fireEvent.press(screen.getByRole("tab", { name: "Monthly" }));
  const month = new Date(today + "T12:00:00").toLocaleDateString("en-IN", { month: "long", year: "numeric" });
  expect(screen.getAllByText(month).length).toBeGreaterThan(0);
  await fireEvent.changeText(screen.getByLabelText("Search transactions"), "bonus");
  expect(screen.getByText("1 transaction")).toBeTruthy();
  await press("Clear filters");
  expect(screen.getByText("3 transactions")).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText("Search transactions"), "zzz");
  expect(screen.getByText("No matching transactions")).toBeTruthy();
});

test("filter sheet counts chips, rejects min above max and filters by account", async () => {
  await render(<FinanceScreen />);
  await press("Filter and sort");
  await press("Account: Cash");
  await fireEvent.changeText(screen.getByLabelText("Minimum amount"), "500");
  await fireEvent.changeText(screen.getByLabelText("Maximum amount"), "100");
  expect(screen.getByText("Minimum must not be more than maximum.")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Apply filters" })).toBeDisabled();
  await fireEvent.changeText(screen.getByLabelText("Minimum amount"), "");
  await fireEvent.changeText(screen.getByLabelText("Maximum amount"), "");
  await press("Apply filters");
  // The transfer appears under Cash as its destination.
  expect(screen.getByText("2 transactions")).toBeTruthy();
  expect(screen.getByRole("button", { name: /1 filters active/ })).toBeTruthy();
  await press("Clear filters");
  expect(screen.getByText("3 transactions")).toBeTruthy();
});

test("category from Overview opens filtered; long press offers duplicate and delete", async () => {
  params.mockReturnValue({ section: "transactions", category: "food" });
  await render(<FinanceScreen />);
  expect(screen.getByText("1 transaction")).toBeTruthy();
  await fireEvent(screen.getByRole("button", { name: /^Edit Lunch/ }), "longPress");
  await press(/^Duplicate/);
  expect(router.push).toHaveBeenCalledWith({ pathname: "/expenses/entry", params: { duplicate: "lunch" } });
  await fireEvent(screen.getByRole("button", { name: /^Edit Lunch/ }), "longPress");
  await press("Delete");
  await confirmPopup("Delete this transaction?");
  await waitFor(() => expect(financeView(useHub.getState().rows).entries.some((e) => e.id === "lunch")).toBe(false));
  await act(async () => {});
  expect(screen.getByText("No matching transactions")).toBeTruthy();
  await fireEvent.press(screen.getByRole("button", { name: "Clear filters" }));
  await press(/^Edit Bonus/);
  expect(router.push).toHaveBeenCalledWith({ pathname: "/expenses/entry", params: { id: "bonus" } });
});

test("Hide amounts also masks the transaction deletion prompt", async () => {
  await write([{ kind: "expenses.preferences", id: "settings", updated: 0, deleted: false,
    value: { ...financeView(useHub.getState().rows).prefs, hideAmounts: true } }]);
  await render(<FinanceScreen />);
  await fireEvent(screen.getByRole("button", { name: /^Edit Lunch/ }), "longPress");
  await press("Delete");
  const popup = usePopupStore.getState().current;
  usePopupStore.getState().complete(false);
  expect(popup?.details?.find((item) => item.label === "Amount")?.value).toBe("••••");
});
