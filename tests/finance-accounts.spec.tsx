import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { router, useLocalSearchParams } from "expo-router";
import { initialize, useHub, write } from "../src/hub/storage";
import { FinanceScreen } from "../src/expenses/shell";
import { AccountRoute } from "../src/expenses/routes";
import { deleteAccount } from "../src/expenses/actions";
import { balances, financeView } from "../src/expenses/ledger";
import * as database from "../src/hub/database";
import { dayKey } from "../src/reminders/model";
import { account, confirmPopup, entry, findAmounts, press, resetFinance } from "./finance-helpers";

jest.mock("expo-sqlite", () => require("./finance-mocks.cjs").sqlite());
jest.mock("expo-sqlite/kv-store", () => require("./finance-mocks.cjs").kv());
jest.mock("expo-notifications", () => require("./finance-mocks.cjs").notifications());
jest.mock("expo-router", () => require("./finance-mocks.cjs").router());
jest.mock("expo-crypto", () => require("./finance-mocks.cjs").crypto());
jest.mock("@react-native-community/datetimepicker", () => () => null);

const today = dayKey(new Date());
const params = jest.mocked(useLocalSearchParams);
beforeAll(initialize);
beforeEach(async () => {
  params.mockReturnValue({});
  jest.mocked(router.push).mockClear();
  await resetFinance();
});

test("account list groups Assets and Liabilities with totals and reorders with buttons", async () => {
  await write([
    account("bank", "HDFC Savings", "savings", 5000_00, { order: 1 }),
    account("card", "Travel Card", "credit_card", -1200_00, { order: 2 }),
    account("wallet", "Old wallet", "wallet", 10_00, { order: 3, hidden: true }),
  ]);
  params.mockReturnValue({ section: "accounts" });
  await render(<FinanceScreen />);
  expect(screen.getByRole("header", { name: "Assets" })).toBeTruthy();
  expect(screen.getByRole("header", { name: "Liabilities" })).toBeTruthy();
  // Net worth: 5000 (bank) + 0 (cash) + 10 (hidden, still in total) − 1200 (card).
  expect(await findAmounts("₹3,810.00")).not.toHaveLength(0);
  expect(await findAmounts("₹5,000.00")).not.toHaveLength(0);
  expect(await findAmounts("-₹1,200.00")).not.toHaveLength(0);
  expect(screen.queryByText("Old wallet")).toBeNull();
  await press("Reorder accounts");
  await press("Move HDFC Savings up");
  const ids = () => financeView(useHub.getState().rows).accounts.map((a) => a.id);
  await waitFor(() => expect(ids().indexOf("bank")).toBeLessThan(ids().indexOf("cash")));
  // The hidden account stays out of the list but its row is kept.
  expect(ids()).toContain("wallet");
  await fireEvent.press(screen.getByRole("switch", { name: "Show hidden and archived accounts" }));
  await press(/^Open Old wallet/);
  expect(router.push).toHaveBeenCalledWith({ pathname: "/expenses/account", params: { id: "wallet" } });
});

test("detail shows the account history and this month's income and expense", async () => {
  await write([
    account("bank", "HDFC Savings", "savings", 1000_00),
    entry({ type: "income", amount: 500_00, account: "bank", category: "salary", title: "Salary", date: today }),
    entry({ type: "expense", amount: 120_00, account: "bank", category: "food", title: "Groceries run", date: today }),
    entry({ type: "transfer", amount: 100_00, account: "bank", toAccount: "cash", date: today }),
    entry({ type: "expense", amount: 9_00, account: "cash", category: "food", title: "Tea", date: today }),
  ]);
  params.mockReturnValue({ id: "bank" });
  await render(<AccountRoute />);
  expect(screen.getByText("HDFC Savings")).toBeTruthy();
  // 1000 + 500 − 120 − 100
  expect(await findAmounts("₹1,280.00")).not.toHaveLength(0);
  expect(await findAmounts("₹500.00")).not.toHaveLength(0);
  expect(await findAmounts("₹120.00")).not.toHaveLength(0);
  expect(screen.getByText("Groceries run")).toBeTruthy();
  expect(screen.getByText(/^HDFC Savings → Cash/)).toBeTruthy();
  expect(screen.queryByText("Tea")).toBeNull();
  await press("Edit HDFC Savings");
  expect(router.push).toHaveBeenCalledWith({ pathname: "/expenses/account", params: { id: "bank", edit: "1" } });
});

test("editor creates a liability and delete removes the account with its transfers in one write", async () => {
  await render(<AccountRoute />);
  expect(screen.getByRole("button", { name: "Save account" })).toBeDisabled();
  await fireEvent.changeText(screen.getByLabelText("Account name"), "Car loan");
  await press("Loan");
  await fireEvent.changeText(screen.getByLabelText(/^Amount owed today/), "2,50,000");
  await press("Save account");
  await waitFor(() => expect(router.back).toHaveBeenCalled());
  const loan = financeView(useHub.getState().rows).accounts.find((a) => a.name === "Car loan")!;
  expect(loan).toMatchObject({ type: "loan", opening: -250000_00 });
  await screen.unmount();

  await write([
    entry({ type: "transfer", amount: 5000_00, account: "cash", toAccount: loan.id, date: today }, "emi"),
    entry({ type: "expense", amount: 50_00, account: "cash", category: "food", date: today }, "food"),
  ]);
  const save = jest.spyOn(database, "saveRecords");
  params.mockReturnValue({ id: loan.id, edit: "1" });
  await render(<AccountRoute />);
  expect(screen.getByText("1 transaction uses this account.")).toBeTruthy();
  await press("Delete account");
  await confirmPopup("Delete Car loan?");
  await waitFor(() => expect(save).toHaveBeenCalled());
  expect(save).toHaveBeenCalledTimes(1);
  expect(save.mock.calls[0][0].map((r) => r.id).sort()).toEqual(["emi", loan.id].sort());
  const f = financeView(useHub.getState().rows);
  expect(f.accounts.some((a) => a.id === loan.id)).toBe(false);
  expect(f.entries.map((e) => e.id)).toEqual(["food"]);
  expect(balances(f, today).get("cash")).toBe(-50_00);
  save.mockRestore();
  await expect(deleteAccount("cash", true)).rejects.toThrow(/at least one account/);
});
