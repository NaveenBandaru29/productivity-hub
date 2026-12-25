import { act, fireEvent, screen } from "@testing-library/react-native";
import { recordSchema, type Row } from "../src/hub/backup";
import { usePopupStore } from "../src/hub/popup-store";
import { initialize, useHub } from "../src/hub/storage";

export const press = (name: string | RegExp) =>
  fireEvent.press(screen.getByRole("button", { name }));
export async function confirmPopup(title: string | RegExp) {
  const popup = usePopupStore.getState().current;
  expect(popup?.title).toMatch(title);
  await act(async () => {
    await popup?.onConfirm?.();
    usePopupStore.getState().complete(true);
  });
}
export function cancelPopup() {
  act(() => usePopupStore.getState().complete(false));
}
/** Main figures count up to their value, so wait for the amount to arrive. */
export const findAmounts = (text: string) =>
  screen.findAllByText(text, {}, { timeout: 3000 });
let n = 0;
export function entry(value: Record<string, unknown>, id = "t" + ++n): Row {
  return recordSchema.parse({
    kind: "expenses.entry",
    id,
    updated: 0,
    deleted: false,
    value: { currency: "INR", title: "", ...value },
  });
}
export function account(id: string, name: string, type = "bank", opening = 0, extra: Record<string, unknown> = {}): Row {
  return recordSchema.parse({
    kind: "expenses.account",
    id,
    updated: 0,
    deleted: false,
    value: { id, name, type, opening, currency: "INR", color: "#1d4e89", icon: "bank", order: 1, ...extra },
  });
}
/** Removes every finance row so each test starts from code defaults. */
export async function resetFinance() {
  const { __db } = jest.requireMock("expo-sqlite") as { __db: { exec: (sql: string) => void } };
  await initialize();
  for (const table of ["expense_entries", "expense_accounts", "expense_categories", "expense_preferences"])
    __db.exec("DELETE FROM " + table);
  useHub.setState({ rows: [] });
  await initialize();
}
