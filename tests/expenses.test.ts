import { test } from "node:test";
import assert from "node:assert/strict";
import { backupSchema, encodeBackup, recordSchema } from "../src/hub/backup";
import { readPaise, money, shiftMonth, type Expense } from "../src/expenses/model";
import { byCategory, financeView, totals } from "../src/expenses/ledger";
import {
  busiestDay,
  weeklyMetrics,
  summarizeMetric,
} from "../src/insights/metrics";

const item = recordSchema.parse({
  kind: "expenses.entry",
  id: "test",
  updated: 1,
  deleted: false,
  value: {
    title: "Tea",
    currency: "INR",
    date: "2024-02-29",
    paise: 1205,
    category: "Food",
  },
}) as Expense;
test("INR decimal inputs stay exact and use lakh grouping", () => {
  assert.equal(readPaise("0.29"), 29);
  assert.equal(readPaise(".5"), 50);
  assert.equal(readPaise(" 123456.2 "), 12345620);
  assert.equal(money(12345620), "₹1,23,456.20");
  for (const text of [
    "0",
    "-1",
    "1e2",
    "1,200",
    "0.0001",
    "a",
    "",
    ".",
    "1000000000",
  ])
    assert.equal(readPaise(text), null);
});
test("expense reports cross leap days and years, ignore tombstones and never score spending as productivity", () => {
  assert.equal(shiftMonth("2025-01", -1), "2024-12");
  assert.equal(shiftMonth("2024-12", 1), "2025-01");
  const rows: Expense[] = [
    item,
    { ...item, id: "old", deleted: true },
    {
      ...item,
      id: "bus",
      value: {
        ...item.value,
        date: "2024-03-01",
        category: "travel",
        amount: 2010,
      },
    },
  ];
  const f = financeView(rows);
  const feb = { from: "2024-02-01", through: "2024-02-29" };
  assert.equal(totals(f, feb).expense, 1205);
  assert.deepEqual(byCategory(f, feb, "expense", "top"), [
    { category: "food", amount: 1205 },
  ]);
  const summary = summarizeMetric(weeklyMetrics.expenses, {
    rows,
    today: "2024-03-01",
    usage: [],
  });
  assert.equal(summary.current, 3215);
  assert.equal(busiestDay([{ id: "expenses", summary }]), null);
});
test("version 12 backups stay readable and new backups use version 13", () => {
  const v12 = {
    app: "minimal-productivity-hub",
    version: 12,
    records: [
      {
        kind: "expenses.entry",
        id: "test",
        updated: 1,
        deleted: false,
        value: { title: "Tea", currency: "INR", date: "2024-02-29", paise: 1205, category: "Food" },
      },
    ],
  };
  assert.deepEqual(backupSchema.parse(v12).records, [item]);
  const backup = JSON.parse(encodeBackup([item]));
  assert.equal(backup.version, 13);
  assert.deepEqual(backupSchema.parse(backup).records, [item]);
  assert.equal(
    backupSchema.safeParse({ ...backup, version: 11 }).success,
    false,
  );
  assert.equal(
    backupSchema.safeParse({ ...backup, version: 11, records: [] }).success,
    true,
  );
  for (const change of [
    { date: "2023-02-29" },
    { currency: "usd" },
    { amount: 0 },
    { amount: 1.1 },
  ]) {
    const bad = { ...item, value: { ...item.value, ...change } };
    assert.equal(
      backupSchema.safeParse({ ...backup, records: [bad] }).success,
      false,
    );
  }
});
