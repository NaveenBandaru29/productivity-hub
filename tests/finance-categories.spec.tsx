import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { useLocalSearchParams } from "expo-router";
import { initialize, useHub, write } from "../src/hub/storage";
import { CategoryManager } from "../src/expenses/categories/manager";
import { financeView } from "../src/expenses/ledger";
import { categoryPath } from "../src/expenses/changes";
import { dayKey } from "../src/reminders/model";
import { entry, press, resetFinance } from "./finance-helpers";

jest.mock("expo-sqlite", () => require("./finance-mocks.cjs").sqlite());
jest.mock("expo-sqlite/kv-store", () => require("./finance-mocks.cjs").kv());
jest.mock("expo-notifications", () => require("./finance-mocks.cjs").notifications());
jest.mock("expo-router", () => require("./finance-mocks.cjs").router());
jest.mock("expo-crypto", () => require("./finance-mocks.cjs").crypto());
jest.mock("@react-native-community/datetimepicker", () => () => null);

const f = () => financeView(useHub.getState().rows);
beforeAll(initialize);
beforeEach(async () => {
  jest.mocked(useLocalSearchParams).mockReturnValue({});
  await resetFinance();
});

test("adds a subcategory, renames a default and hides a category with history", async () => {
  await write([entry({ type: "expense", amount: 100, account: "cash", category: "food", date: dayKey(new Date()) })]);
  await render(<CategoryManager />);
  await press("Add subcategory to Food");
  await fireEvent.changeText(screen.getByLabelText("Category name"), "Groceries");
  await press("Save category");
  await waitFor(() => expect(f().categories.some((c) => c.name === "Groceries")).toBe(true));
  const groceries = f().categories.find((c) => c.name === "Groceries")!;
  expect(groceries.parent).toBe("food");
  expect(categoryPath(f(), groceries.id)).toBe("Food › Groceries");
  await screen.findByRole("button", { name: "Edit Groceries" });
  // Food has a child now, so it can't move under another category.
  await press(/^Edit Food/);
  await fireEvent.changeText(screen.getByLabelText("Category name"), "Meals");
  expect(screen.getByRole("button", { name: "Travel" })).toBeDisabled();
  await press("Save category");
  await waitFor(() => expect(f().categories.find((c) => c.id === "food")?.name).toBe("Meals"));
  await press("Hide Meals");
  await waitFor(() => expect(f().categories.find((c) => c.id === "food")?.hidden).toBe(true));
  expect(f().categories.find((c) => c.id === groceries.id)?.hidden).toBe(true);
  expect(f().entries).toHaveLength(1);
  expect(await screen.findByRole("button", { name: "Edit Meals, hidden" })).toBeTruthy();
});

test("income categories are managed on their own tab", async () => {
  await render(<CategoryManager />);
  await fireEvent.press(screen.getByRole("tab", { name: "Income" }));
  expect(screen.getByRole("button", { name: "Edit Salary" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Edit Food" })).toBeNull();
  await press("Add income category");
  await fireEvent.changeText(screen.getByLabelText("Category name"), "Freelance");
  await press("Save category");
  await waitFor(() => expect(f().categories.find((c) => c.name === "Freelance")?.type).toBe("income"));
});
