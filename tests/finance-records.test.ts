import { test } from "node:test";
import assert from "node:assert/strict";
import { backupSchema, encodeBackup, recordSchema, type Row } from "../src/hub/backup";
import { maxMinor } from "../src/expenses/records";

const legacy = {
  kind: "expenses.entry",
  id: "lunch",
  updated: 1,
  deleted: false,
  value: {
    currency: "INR",
    paise: 12550,
    title: "Lunch",
    category: "Food",
    date: "2026-12-01",
  },
};
const expense = {
  kind: "expenses.entry",
  id: "e1",
  updated: 1,
  deleted: false,
  value: {
    type: "expense",
    amount: 5000,
    currency: "INR",
    date: "2026-12-02",
    account: "cash",
    category: "food",
    title: "Tea",
  },
};
const account = {
  kind: "expenses.account",
  id: "bank",
  updated: 1,
  deleted: false,
  value: {
    id: "bank",
    name: "Bank",
    type: "bank",
    opening: 100000,
    currency: "INR",
    color: "#1d4e89",
    icon: "bank",
    note: "",
    includeInTotal: true,
    hidden: false,
    archived: false,
    order: 1,
  },
};

test("legacy entry upgrades", () => {
  const row = recordSchema.parse(legacy);
  assert.equal(row.kind, "expenses.entry");
  if (row.kind !== "expenses.entry") return;
  assert.equal(row.value.type, "expense");
  assert.equal(row.value.amount, 12550);
  assert.equal(row.value.account, "cash");
  assert.equal(row.value.category, "food");
  assert.deepEqual(row.value.tags, []);
  assert.equal(row.value.fee, 0);
  assert.equal(row.value.note, "");
  assert.equal(row.value.title, "Lunch");
  assert.equal("paise" in row.value, false);
  // A legacy entry with an unknown category or currency is still rejected.
  for (const change of [{ category: "Rent" }, { currency: "USD" }, { paise: 0 }])
    assert.equal(
      recordSchema.safeParse({ ...legacy, value: { ...legacy.value, ...change } }).success,
      false,
    );
});

test("transfer validation", () => {
  const transfer = {
    ...expense,
    value: { ...expense.value, type: "transfer", toAccount: "bank", category: undefined },
  };
  assert.equal(recordSchema.safeParse(transfer).success, true);
  assert.equal(
    recordSchema.safeParse({ ...transfer, value: { ...transfer.value, toAccount: "cash" } }).success,
    false,
  );
  assert.equal(
    recordSchema.safeParse({ ...transfer, value: { ...transfer.value, toAccount: undefined } }).success,
    false,
  );
  assert.equal(
    recordSchema.safeParse({ ...transfer, value: { ...transfer.value, category: "food" } }).success,
    false,
  );
  assert.equal(
    recordSchema.safeParse({ ...expense, value: { ...expense.value, category: undefined } }).success,
    false,
  );
  assert.equal(
    recordSchema.safeParse({ ...expense, value: { ...expense.value, fee: 100 } }).success,
    false,
  );
  assert.equal(
    recordSchema.safeParse({ ...expense, value: { ...expense.value, toAccount: "bank" } }).success,
    false,
  );
});

test("backup v12 still restores", () => {
  const v12 = { app: "minimal-productivity-hub", version: 12, records: [legacy] };
  const parsed = backupSchema.parse(v12);
  assert.equal(parsed.records.length, 1);
  const [row] = parsed.records;
  assert.equal(row.kind === "expenses.entry" && row.value.amount, 12550);
});

test("backup v12 rejects expenses.account", () => {
  const v12 = { app: "minimal-productivity-hub", version: 12, records: [account] };
  assert.equal(backupSchema.safeParse(v12).success, false);
  assert.equal(backupSchema.safeParse({ ...v12, version: 13 }).success, true);
});

test("encodeBackup of finance rows gives version 13", () => {
  const rows = [recordSchema.parse(account)] as Row[];
  const backup = JSON.parse(encodeBackup(rows));
  assert.equal(backup.version, 13);
  assert.equal(backupSchema.safeParse(backup).success, true);
  const entries = JSON.parse(encodeBackup([recordSchema.parse(expense)]));
  assert.equal(entries.version, 13);
  assert.deepEqual(backupSchema.parse(entries).records, [recordSchema.parse(expense)]);
});

test("amount bounds", () => {
  for (const amount of [0, -5, maxMinor + 1, 1.5])
    assert.equal(
      recordSchema.safeParse({ ...expense, value: { ...expense.value, amount } }).success,
      false,
      String(amount),
    );
  assert.equal(
    recordSchema.safeParse({ ...expense, value: { ...expense.value, amount: maxMinor } }).success,
    true,
  );
});

test("categories and preferences validate their ids", () => {
  const category = {
    kind: "expenses.category",
    id: "groceries",
    updated: 1,
    deleted: false,
    value: { id: "groceries", name: "Groceries", type: "expense", parent: "food", icon: "cart", color: "#2f7d4f", order: 0, hidden: false },
  };
  assert.equal(recordSchema.safeParse(category).success, true);
  assert.equal(recordSchema.safeParse({ ...category, id: "other" }).success, false);
  const prefs = { kind: "expenses.preferences", id: "settings", updated: 1, deleted: false, value: { currency: "USD" } };
  const parsed = recordSchema.parse(prefs);
  assert.equal(parsed.kind === "expenses.preferences" && parsed.value.grouping, "indian");
  assert.equal(recordSchema.safeParse({ ...prefs, id: "x" }).success, false);
  assert.equal(recordSchema.safeParse({ ...prefs, value: { currency: "usd" } }).success, false);
  assert.equal(recordSchema.safeParse({ ...account, value: { ...account.value, id: "x" } }).success, false);
});
