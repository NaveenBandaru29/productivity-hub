import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { router, useLocalSearchParams } from "expo-router";
import { initialize, useHub, write } from "../src/hub/storage";
import { EntryRoute } from "../src/expenses/routes";
import { balances, financeView } from "../src/expenses/ledger";
import { dayKey, shiftDay } from "../src/reminders/model";
import { account, entry, press, resetFinance } from "./finance-helpers";

jest.mock("expo-sqlite", () => require("./finance-mocks.cjs").sqlite());
jest.mock("expo-sqlite/kv-store", () => require("./finance-mocks.cjs").kv());
jest.mock("expo-notifications", () => require("./finance-mocks.cjs").notifications());
jest.mock("expo-router", () => require("./finance-mocks.cjs").router());
jest.mock("expo-crypto", () => require("./finance-mocks.cjs").crypto());
jest.mock("@react-native-community/datetimepicker", () => () => null);

const today = dayKey(new Date());
const params = jest.mocked(useLocalSearchParams);
const f = () => financeView(useHub.getState().rows);
beforeAll(initialize);
beforeEach(async () => {
  params.mockReturnValue({});
  jest.mocked(router.back).mockClear();
  await resetFinance();
  await write([account("bank", "Bank", "bank", 1000_00)]);
});

test("switching type keeps the amount and transfer shows accounts and fee", async () => {
  await render(<EntryRoute />);
  const save = () => screen.getByRole("button", { name: /^Save / });
  expect(save()).toBeDisabled();
  expect(screen.getByText("Enter an amount.")).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText("Amount (₹)"), "120+30.5");
  expect(screen.getByText("= ₹150.50")).toBeTruthy();
  expect(screen.getByText("Category")).toBeTruthy();
  await fireEvent.press(screen.getByRole("tab", { name: "Transfer" }));
  expect(screen.getByLabelText("Amount (₹)").props.value).toBe("120+30.5");
  expect(screen.queryByText("Category")).toBeNull();
  expect(screen.getByText("To account")).toBeTruthy();
  expect(screen.getByLabelText("Fee (optional) (₹)")).toBeTruthy();
  // The default destination is another account; choosing the same one blocks saving.
  await press("To account: Cash");
  expect(screen.getAllByText("Choose a different account.").length).toBeGreaterThan(0);
  expect(save()).toBeDisabled();
  await press("To account: Bank");
  await press("From account: Cash");
  await fireEvent.changeText(screen.getByLabelText("Fee (optional) (₹)"), "2");
  expect(save()).toBeEnabled();
  await press("Save transfer");
  await waitFor(() => expect(router.back).toHaveBeenCalled());
  const [saved] = f().entries;
  expect(saved.value).toMatchObject({ type: "transfer", amount: 15050, fee: 200, account: "cash", toAccount: "bank", feeCategory: "fees" });
  expect(saved.value.category).toBeUndefined();
  expect(balances(f(), today).get("bank")).toBe(1000_00 + 150_50);
  expect(balances(f(), today).get("cash")).toBe(-152_50);
});

test("save stays disabled with a message until the amount is valid", async () => {
  await render(<EntryRoute />);
  const amount = screen.getByLabelText("Amount (₹)");
  await fireEvent.changeText(amount, "5-10");
  expect(screen.getAllByText("Amount must be more than zero.").length).toBeGreaterThan(0);
  expect(screen.getByRole("button", { name: "Save expense" })).toBeDisabled();
  await fireEvent.changeText(amount, "1/0");
  expect(screen.getAllByText("Can't divide by zero.").length).toBeGreaterThan(0);
  // Extra decimals round once, half-up, and the rounded amount is shown.
  await fireEvent.changeText(amount, "12.555");
  expect(screen.getByText("= ₹12.56")).toBeTruthy();
  await fireEvent.changeText(amount, "12.50");
  expect(screen.queryByText(/^= /)).toBeNull();
  await fireEvent.changeText(amount, "100/3");
  expect(screen.getByRole("button", { name: "Save expense" })).toBeEnabled();
  await press("Travel");
  await press("Save expense");
  await waitFor(() => expect(router.back).toHaveBeenCalled());
  expect(f().entries[0].value).toMatchObject({ type: "expense", amount: 3333, category: "travel", account: "cash" });
});

test("future dates are allowed and marked scheduled", async () => {
  const future = shiftDay(today, 5);
  params.mockReturnValue({ date: future, type: "income" });
  await render(<EntryRoute />);
  expect(screen.getByText(/^Scheduled for/)).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText("Amount (₹)"), "500");
  await press("Save income");
  await waitFor(() => expect(router.back).toHaveBeenCalled());
  expect(f().entries[0].value).toMatchObject({ type: "income", date: future, category: "salary" });
  expect(balances(f(), today).get("cash")).toBe(0);
  expect(balances(f(), future).get("cash")).toBe(500_00);
});

test("editing an existing entry moves it between accounts", async () => {
  await write([entry({ type: "expense", amount: 200_00, account: "cash", category: "food", title: "Dinner", date: today }, "dinner")]);
  expect(balances(f(), today).get("cash")).toBe(-200_00);
  params.mockReturnValue({ id: "dinner" });
  await render(<EntryRoute />);
  expect(screen.getByLabelText("Amount (₹)").props.value).toBe("200");
  expect(screen.getByLabelText("Description (optional)").props.value).toBe("Dinner");
  await press("Paid from: Bank");
  await fireEvent.changeText(screen.getByLabelText("Amount (₹)"), "250");
  await press("Save expense");
  await waitFor(() => expect(router.back).toHaveBeenCalled());
  const b = balances(f(), today);
  expect(b.get("cash")).toBe(0);
  expect(b.get("bank")).toBe(1000_00 - 250_00);
  expect(f().entries).toHaveLength(1);
});

test("default account preference preselects, tags de-duplicate, deleted entry is unavailable", async () => {
  await write([
    {
      kind: "expenses.preferences",
      id: "settings",
      updated: 0,
      deleted: false,
      value: { ...f().prefs, defaultAccount: "bank" },
    },
  ]);
  await render(<EntryRoute />);
  expect(screen.getByRole("button", { name: "Paid from: Bank", selected: true })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Paid from: Cash", selected: false })).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText("Amount (₹)"), "10");
  const tags = screen.getByLabelText("Tags (optional)");
  await fireEvent.changeText(tags, "Trip");
  await fireEvent(tags, "submitEditing");
  await fireEvent.changeText(tags, "trip");
  await fireEvent(tags, "submitEditing");
  await press("Save expense");
  await waitFor(() => expect(router.back).toHaveBeenCalled());
  expect(f().entries[0].value).toMatchObject({ account: "bank", tags: ["Trip"] });
  await screen.unmount();
  params.mockReturnValue({ id: "missing" });
  await render(<EntryRoute />);
  expect(screen.getByText("Transaction unavailable")).toBeTruthy();
});
