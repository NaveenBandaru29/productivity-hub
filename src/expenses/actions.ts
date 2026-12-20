import { randomUUID } from "expo-crypto";
import { mutateRows } from "../hub/storage";
import {
  accountArchive,
  accountDeletion,
  accountOrder,
  accountRow,
  categoryHide,
  categoryMove,
  categorySave,
  entrySave,
  preferencesPatch,
} from "./changes";
import { financeView } from "./ledger";
import type {
  AccountValue,
  CategoryValue,
  EntryValue,
  PreferencesValue,
} from "./records";

// Every finance write is one mutateRows call, so related rows change together.

export function saveAccount(value: AccountValue) {
  return mutateRows(() => [accountRow({ ...value, name: value.name.trim() })]);
}
export function newAccountId() {
  return randomUUID();
}
export function reorderAccounts(ids: string[]) {
  return mutateRows((rows) => accountOrder(rows, ids));
}
export function archiveAccount(id: string) {
  return mutateRows((rows) => accountArchive(rows, id));
}
export function restoreAccount(id: string) {
  return mutateRows((rows) => {
    const account = financeView(rows).accounts.find((a) => a.id === id);
    if (!account) throw Error("This account was deleted.");
    return [accountRow({ ...account, archived: false, hidden: false })];
  });
}
/** Deletes an account and every transaction that touches it, in one write. */
export function deleteAccount(id: string, withEntries: true) {
  void withEntries;
  return mutateRows((rows) => accountDeletion(rows, id));
}

export function saveEntry(value: EntryValue, id?: string) {
  const key = id ?? randomUUID();
  return mutateRows((rows) => entrySave(rows, value, key)).then(() => key);
}
export function deleteEntry(id: string) {
  return mutateRows((rows) => {
    const row = rows.find((r) => r.kind === "expenses.entry" && r.id === id);
    if (!row || row.deleted) return [];
    return [{ ...row, updated: 0, deleted: true }];
  });
}

export function saveCategory(value: CategoryValue) {
  return mutateRows((rows) => categorySave(rows, value));
}
export function newCategoryId() {
  return randomUUID();
}
export function hideCategory(id: string, hidden = true) {
  return mutateRows((rows) => categoryHide(rows, id, hidden));
}
export function moveCategory(id: string, toParent?: string) {
  return mutateRows((rows) => categoryMove(rows, id, toParent));
}

export function savePreferences(patch: Partial<PreferencesValue>) {
  return mutateRows((rows) => preferencesPatch(rows, patch));
}
