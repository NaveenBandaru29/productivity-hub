import type { Row } from "../hub/backup";
import { percent } from "./money";
import {
  preferencesValue,
  type AccountType,
  type AccountValue,
  type CategoryValue,
  type PreferencesValue,
} from "./records";

export type Entry = Extract<Row, { kind: "expenses.entry" }>;
export type Account = AccountValue;
export type Category = CategoryValue;
export type Preferences = PreferencesValue;
export type DateRange = { from: string; through: string };
export type Finance = {
  accounts: Account[];
  categories: Category[];
  entries: Entry[];
  prefs: Preferences;
};

/** Swatches shared by accounts and categories. */
export const financeColors = [
  "#1d4e89",
  "#2f7d4f",
  "#b5542c",
  "#7a4fb5",
  "#b0306a",
  "#0f7c86",
  "#8a6d1a",
  "#5b6472",
] as const;

// Defaults live in code. A stored row with the same id overrides one.
export const defaultAccounts: Account[] = [
  {
    id: "cash",
    name: "Cash",
    type: "cash",
    opening: 0,
    currency: "INR",
    color: "#2f7d4f",
    icon: "wallet",
    note: "",
    includeInTotal: true,
    hidden: false,
    archived: false,
    order: 0,
  },
];
const category = (
  id: string,
  name: string,
  type: "expense" | "income",
  icon: string,
  order: number,
): Category => ({
  id,
  name,
  type,
  icon,
  color: financeColors[order % financeColors.length],
  order,
  hidden: false,
});
export const defaultCategories: Category[] = [
  category("food", "Food", "expense", "food", 0),
  category("travel", "Travel", "expense", "travel", 1),
  category("shopping", "Shopping", "expense", "shopping", 2),
  category("home", "Home", "expense", "home", 3),
  category("bills", "Bills", "expense", "bills", 4),
  category("health", "Health", "expense", "health", 5),
  category("leisure", "Leisure", "expense", "leisure", 6),
  category("other", "Other", "expense", "other", 7),
  category("fees", "Fees & charges", "expense", "percent", 8),
  category("loan-interest", "Loan interest", "expense", "loan", 9),
  category("salary", "Salary", "income", "salary", 0),
  category("business", "Business", "income", "business", 1),
  category("interest", "Interest", "income", "percent", 2),
  category("gift", "Gifts", "income", "gift", 3),
  category("refund", "Refunds", "income", "refund", 4),
  category("other-income", "Other income", "income", "other", 5),
];
export const defaultPreferences: Preferences = preferencesValue.parse({});

function compareEntries(a: Entry, b: Entry) {
  return (
    b.value.date.localeCompare(a.value.date) ||
    (b.value.time ?? "").localeCompare(a.value.time ?? "") ||
    b.updated - a.updated
  );
}
const byOrder = <T extends { order: number; name: string }>(a: T, b: T) =>
  a.order - b.order || a.name.localeCompare(b.name);

const views = new WeakMap<Row[], Finance>();
/** The finance data in one view: defaults merged with stored rows, tombstones dropped. */
export function financeView(rows: Row[]): Finance {
  const cached = views.get(rows);
  if (cached) return cached;
  const accounts = new Map(defaultAccounts.map((a) => [a.id, a]));
  const categories = new Map(defaultCategories.map((c) => [c.id, c]));
  const removed = new Set<string>();
  let prefs = defaultPreferences;
  const entries: Entry[] = [];
  for (const row of rows) {
    if (row.kind === "expenses.entry") {
      if (!row.deleted) entries.push(row);
    } else if (row.kind === "expenses.account") {
      if (row.deleted) {
        accounts.delete(row.id);
        removed.add(row.id);
      } else accounts.set(row.id, row.value);
    } else if (row.kind === "expenses.category") {
      if (row.deleted) categories.delete(row.id);
      else categories.set(row.id, row.value);
    } else if (row.kind === "expenses.preferences" && !row.deleted)
      prefs = row.value;
  }
  const view: Finance = {
    accounts: [...accounts.values()]
      // A default account carries the app currency.
      .map((a) =>
        a.id === "cash" && !rows.some((r) => r.kind === "expenses.account" && r.id === "cash")
          ? { ...a, currency: prefs.currency }
          : a,
      )
      .sort(byOrder),
    categories: [...categories.values()].sort(byOrder),
    entries: entries.sort(compareEntries),
    prefs,
  };
  views.set(rows, view);
  return view;
}

/** The balance changes one entry makes. Transfers move money and never count as income or expense. */
export function postings(e: Entry): { account: string; amount: number }[] {
  const v = e.value;
  if (v.type === "expense") return [{ account: v.account, amount: -v.amount }];
  if (v.type === "income") return [{ account: v.account, amount: v.amount }];
  return [
    { account: v.account, amount: -(v.amount + v.fee) },
    { account: v.toAccount!, amount: v.amount },
  ];
}

/** Opening balance plus every posting dated on or before asOf. */
export function balances(f: Finance, asOf: string) {
  const result = new Map<string, number>();
  for (const a of f.accounts) result.set(a.id, a.opening);
  for (const e of f.entries) {
    if (e.value.date > asOf) continue;
    for (const p of postings(e))
      result.set(p.account, (result.get(p.account) ?? 0) + p.amount);
  }
  return result;
}

export type EntryPredicate = (e: Entry) => boolean;
const inRange = (e: Entry, r: DateRange) =>
  e.value.date >= r.from && e.value.date <= r.through;

/** Income and expense in a range. Transfer fees count as expense; transfers do not. */
export function totals(f: Finance, range: DateRange, filter?: EntryPredicate) {
  let income = 0;
  let expense = 0;
  for (const e of f.entries) {
    if (!inRange(e, range) || (filter && !filter(e))) continue;
    if (e.value.type === "income") income += e.value.amount;
    else if (e.value.type === "expense") expense += e.value.amount;
    else expense += e.value.fee;
  }
  const net = income - expense;
  return {
    income,
    expense,
    net,
    savingsRate: income ? percent(net, income) : null,
  };
}

/** The category an entry's spending or earning counts toward, if any. */
export function entryCategory(e: Entry) {
  if (e.value.type !== "transfer") return e.value.category!;
  return e.value.fee ? (e.value.feeCategory ?? "fees") : null;
}
/** Expense or income per category, largest first. "top" rolls subcategories into their parent. */
export function byCategory(
  f: Finance,
  range: DateRange,
  type: "expense" | "income",
  level: "top" | "sub",
  filter?: EntryPredicate,
) {
  const parents = new Map(f.categories.map((c) => [c.id, c.parent]));
  const sums = new Map<string, number>();
  for (const e of f.entries) {
    if (!inRange(e, range) || (filter && !filter(e))) continue;
    const amount =
      e.value.type === type
        ? e.value.amount
        : type === "expense" && e.value.type === "transfer"
          ? e.value.fee
          : 0;
    const id = entryCategory(e);
    if (!amount || !id) continue;
    const key = level === "top" ? (parents.get(id) ?? id) : id;
    sums.set(key, (sums.get(key) ?? 0) + amount);
  }
  return [...sums]
    .map(([category, amount]) => ({ category, amount }))
    .sort((a, b) => b.amount - a.amount || a.category.localeCompare(b.category));
}

export function accountClass(type: AccountType): "asset" | "liability" {
  return type === "credit_card" || type === "loan" ? "liability" : "asset";
}

/** Assets, money owed and the difference, for accounts included in totals. */
export function netWorth(
  f: Finance,
  asOf: string,
  valuations?: Map<string, number>,
) {
  const b = balances(f, asOf);
  let assets = 0;
  let liabilities = 0;
  for (const a of f.accounts) {
    if (!a.includeInTotal) continue;
    const value = valuations?.get(a.id) ?? b.get(a.id) ?? 0;
    if (accountClass(a.type) === "asset") assets += value;
    else liabilities -= value;
  }
  return { assets, liabilities, net: assets - liabilities };
}

export function findAccount(f: Finance, id: string | undefined) {
  return f.accounts.find((a) => a.id === id);
}
export function findCategory(f: Finance, id: string | null | undefined) {
  return f.categories.find((c) => c.id === id);
}
/** Accounts offered for new entries, in order. */
export function activeAccounts(f: Finance) {
  return f.accounts.filter((a) => !a.hidden && !a.archived);
}
