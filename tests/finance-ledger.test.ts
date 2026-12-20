import { test } from "node:test";
import assert from "node:assert/strict";
import { recordSchema, type Row } from "../src/hub/backup";
import {
  balances,
  byCategory,
  financeView,
  netWorth,
  postings,
  totals,
} from "../src/expenses/ledger";
import { preferencesPatch } from "../src/expenses/changes";
import { formatMoney, minorDigits, parseAmount, percent } from "../src/expenses/money";
import { dayKey, shiftDay } from "../src/reminders/model";

let n = 0;
function entry(value: Record<string, unknown>, id = "e" + ++n): Row {
  return recordSchema.parse({
    kind: "expenses.entry",
    id,
    updated: n,
    deleted: false,
    value: { currency: "INR", date: "2026-12-10", title: "", ...value },
  });
}
function account(id: string, type: string, opening = 0, extra: Record<string, unknown> = {}): Row {
  return recordSchema.parse({
    kind: "expenses.account",
    id,
    updated: 1,
    deleted: false,
    value: { id, name: id, type, opening, currency: "INR", color: "#336699", icon: "bank", order: 1, ...extra },
  });
}
const cashOpening = recordSchema.parse({
  kind: "expenses.account",
  id: "cash",
  updated: 1,
  deleted: false,
  value: { id: "cash", name: "Cash", type: "cash", opening: 1000_00, currency: "INR", color: "#336699", icon: "wallet", order: 0 },
});
const range = { from: "2026-12-01", through: "2026-12-31" };

test("expense, income, transfer balances", () => {
  const rows = [
    cashOpening,
    account("bank", "bank"),
    entry({ type: "expense", amount: 200_00, account: "cash", category: "food" }),
    entry({ type: "income", amount: 500_00, account: "bank", category: "salary" }),
    entry({ type: "transfer", amount: 100_00, fee: 5_00, account: "bank", toAccount: "cash" }),
  ];
  const f = financeView(rows);
  const b = balances(f, "2026-12-31");
  assert.equal(b.get("cash"), 900_00);
  assert.equal(b.get("bank"), 395_00);
  const t = totals(f, range);
  assert.equal(t.income, 500_00);
  assert.equal(t.expense, 205_00);
  assert.equal(t.net, 295_00);
  assert.equal(t.savingsRate, 590);
  assert.deepEqual(byCategory(f, range, "expense", "top"), [
    { category: "food", amount: 200_00 },
    { category: "fees", amount: 5_00 },
  ]);
  assert.equal(totals(f, { from: "2027-01-01", through: "2027-01-31" }).savingsRate, null);
  // Memoized by rows identity.
  assert.equal(financeView(rows), f);
});

test("ledger edits move postings", () => {
  const original = entry({ type: "expense", amount: 300_00, account: "bank", category: "food" }, "move");
  const rows = [account("bank", "bank", 1000_00), account("savings", "savings")];
  const before = balances(financeView([...rows, original]), "2026-12-31");
  assert.equal(before.get("bank"), 700_00);
  const edited = recordSchema.parse({
    ...original,
    updated: 99,
    value: { ...original.value, type: "transfer", account: "cash", toAccount: "savings", category: undefined },
  });
  const after = balances(financeView([...rows, edited]), "2026-12-31");
  assert.equal(after.get("bank"), 1000_00);
  assert.equal(after.get("savings"), 300_00);
  assert.equal(after.get("cash"), -300_00);
  assert.deepEqual(postings(edited.kind === "expenses.entry" ? edited : (null as never)), [
    { account: "cash", amount: -300_00 },
    { account: "savings", amount: 300_00 },
  ]);
  // A deleted entry posts nothing.
  const gone = balances(financeView([...rows, { ...edited, deleted: true }]), "2026-12-31");
  assert.equal(gone.get("savings"), 0);
});

test("credit card purchase and repayment", () => {
  const rows = [
    account("card", "credit_card"),
    account("bank", "bank"),
    entry({ type: "expense", amount: 3000_00, account: "card", category: "shopping" }),
    entry({ type: "transfer", amount: 3000_00, account: "bank", toAccount: "card" }),
  ];
  const f = financeView(rows);
  const b = balances(f, "2026-12-31");
  assert.equal(b.get("card"), 0);
  assert.equal(b.get("bank"), -3000_00);
  assert.equal(totals(f, range).expense, 3000_00);
  const owed = financeView([rows[0], rows[1], rows[2]]);
  assert.deepEqual(netWorth(owed, "2026-12-31"), { assets: 1000_00 * 0, liabilities: 3000_00, net: -3000_00 });
});

test("future-dated entries", () => {
  const today = dayKey(new Date());
  const tomorrow = shiftDay(today, 1);
  const f = financeView([
    entry({ type: "expense", amount: 50_00, account: "cash", category: "food", date: tomorrow }),
  ]);
  assert.equal(balances(f, today).get("cash"), 0);
  assert.equal(balances(f, tomorrow).get("cash"), -50_00);
  assert.equal(totals(f, { from: tomorrow, through: tomorrow }).expense, 50_00);
});

test("subcategories roll up and net worth honours includeInTotal", () => {
  const rows = [
    recordSchema.parse({
      kind: "expenses.category",
      id: "groceries",
      updated: 1,
      deleted: false,
      value: { id: "groceries", name: "Groceries", type: "expense", parent: "food", icon: "cart", color: "#336699", order: 0 },
    }),
    account("hidden-bank", "bank", 500_00, { includeInTotal: false }),
    entry({ type: "expense", amount: 40_00, account: "cash", category: "groceries" }),
    entry({ type: "expense", amount: 60_00, account: "cash", category: "food" }),
  ];
  const f = financeView(rows);
  assert.deepEqual(byCategory(f, range, "expense", "top"), [{ category: "food", amount: 100_00 }]);
  assert.deepEqual(byCategory(f, range, "expense", "sub"), [
    { category: "food", amount: 60_00 },
    { category: "groceries", amount: 40_00 },
  ]);
  assert.deepEqual(netWorth(f, "2026-12-31"), { assets: -100_00, liabilities: 0, net: -100_00 });
  // Code defaults exist without seeded rows.
  assert.ok(f.accounts.some((a) => a.id === "cash"));
  assert.ok(f.categories.some((c) => c.id === "salary" && c.type === "income"));
  assert.equal(f.prefs.currency, "INR");
});

test("formatMoney", () => {
  assert.equal(formatMoney(12345678_90, { currency: "INR", grouping: "indian" }), "₹1,23,45,678.90");
  assert.equal(formatMoney(12345678_90, { currency: "INR", grouping: "international" }), "₹12,345,678.90");
  assert.equal(formatMoney(1500, { currency: "JPY", grouping: "international" }), "¥1,500");
  assert.equal(formatMoney(123450, { currency: "USD", grouping: "international" }), "$1,234.50");
  assert.equal(formatMoney(-5, { currency: "INR", grouping: "indian" }), "-₹0.05");
  assert.equal(formatMoney(5, { currency: "INR", grouping: "indian" }, { sign: true }), "+₹0.05");
  assert.equal(formatMoney(5, { currency: "INR", grouping: "indian" }, { hidden: true }), "••••");
  assert.equal(minorDigits("JPY"), 0);
  assert.equal(minorDigits("INR"), 2);
  assert.equal(percent(1, 3), 333);
  assert.equal(percent(2, 3), 667);
  assert.equal(percent(1, 0), 0);
});

test("parseAmount", () => {
  assert.equal(parseAmount("12.5", "INR"), 1250);
  assert.equal(parseAmount("12.555", "INR"), null);
  assert.equal(parseAmount("1,200", "INR"), 120000);
  assert.equal(parseAmount("", "INR"), null);
  assert.equal(parseAmount("0", "INR"), null);
  assert.equal(parseAmount("-3", "INR"), null);
  assert.equal(parseAmount("1e3", "INR"), null);
  assert.equal(parseAmount(".5", "INR"), 50);
  assert.equal(parseAmount("1500", "JPY"), 1500);
  assert.equal(parseAmount("1500.5", "JPY"), null);
  assert.equal(parseAmount("999999999.99", "INR"), 99_999_999_999);
  assert.equal(parseAmount("1000000000", "INR"), null);
});

test("currency precision changes preserve amounts and fees without rounding", () => {
  const rows = [
    cashOpening,
    account("bank", "bank", -50_00),
    entry({ type: "transfer", account: "cash", toAccount: "bank", amount: 125_00, fee: 2_00 }),
  ];
  const yen = preferencesPatch(rows, { currency: "JPY" });
  const f = financeView(yen);
  assert.equal(f.accounts.find((a) => a.id === "cash")?.opening, 1000);
  assert.equal(f.accounts.find((a) => a.id === "bank")?.opening, -50);
  assert.equal(f.entries[0].value.amount, 125);
  assert.equal(f.entries[0].value.fee, 2);
  const back = financeView(preferencesPatch(yen, { currency: "INR" }));
  assert.equal(back.entries[0].value.amount, 125_00);
  assert.equal(back.entries[0].value.fee, 2_00);
  assert.equal(preferencesPatch(rows, { currency: "USD" }).length, 1);
});

test("a currency switch rejects unrepresentable values before writing", () => {
  const rows = [entry({ type: "expense", account: "cash", category: "food", amount: 123_45 })];
  assert.throws(() => preferencesPatch(rows, { currency: "JPY" }), /rounding/);
  assert.equal(financeView(rows).entries[0].value.amount, 123_45);
  const large = [account("bank", "bank", 99_999_999_999, { currency: "JPY" })];
  assert.throws(() => preferencesPatch(large, { currency: "KWD" }), /limit/);
});
