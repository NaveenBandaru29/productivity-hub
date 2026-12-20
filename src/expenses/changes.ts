import type { Row } from "../hub/backup";
import {
  activeAccounts,
  financeView,
  findAccount,
  findCategory,
  type Entry,
  type Finance,
} from "./ledger";
import { minorDigits } from "./money";
import { maxMinor } from "./records";
import type {
  AccountValue,
  CategoryValue,
  EntryValue,
  PreferencesValue,
} from "./records";

// Pure row builders. actions.ts sends what these return through mutateRows,
// so each write is one exclusive transaction.

export function accountRow(value: AccountValue, deleted = false): Row {
  return { kind: "expenses.account", id: value.id, updated: 0, deleted, value };
}
export function categoryRow(value: CategoryValue, deleted = false): Row {
  return { kind: "expenses.category", id: value.id, updated: 0, deleted, value };
}
export function entryRow(id: string, value: EntryValue, deleted = false): Row {
  return { kind: "expenses.entry", id, updated: 0, deleted, value };
}
export function preferencesRow(value: PreferencesValue): Row {
  return {
    kind: "expenses.preferences",
    id: "settings",
    updated: 0,
    deleted: false,
    value,
  };
}

/** How many live entries touch an account, as source or destination. */
export function accountUsage(f: Finance, id: string) {
  return f.entries.filter(
    (e) => e.value.account === id || e.value.toAccount === id,
  ).length;
}

function requireAnother(f: Finance, id: string) {
  if (!activeAccounts(f).some((a) => a.id !== id))
    throw Error("Keep at least one account. Add another account first.");
}

/** Archive keeps the account and its history but takes it out of lists and pickers. */
export function accountArchive(rows: Row[], id: string): Row[] {
  const f = financeView(rows);
  const account = findAccount(f, id);
  if (!account) throw Error("This account was deleted.");
  requireAnother(f, id);
  return [accountRow({ ...account, archived: true, hidden: true })];
}

/**
 * Deleting an account removes every entry that posts to it, transfers
 * included, in the same write, so no balance is left half-moved.
 */
export function accountDeletion(rows: Row[], id: string): Row[] {
  const f = financeView(rows);
  const account = findAccount(f, id);
  if (!account) throw Error("This account was deleted.");
  requireAnother(f, id);
  return [
    accountRow(account, true),
    ...f.entries
      .filter((e) => e.value.account === id || e.value.toAccount === id)
      .map((e) => ({ ...e, updated: 0, deleted: true })),
  ];
}

/** Rows for accounts whose position changed. Unknown ids are ignored. */
export function accountOrder(rows: Row[], ids: string[]): Row[] {
  const f = financeView(rows);
  return ids.flatMap((id, order) => {
    const account = findAccount(f, id);
    return account && account.order !== order
      ? [accountRow({ ...account, order })]
      : [];
  });
}

/** The account a new entry starts with: the preference, else the first visible account. */
export function defaultAccountId(f: Finance) {
  const visible = activeAccounts(f);
  return (
    visible.find((a) => a.id === f.prefs.defaultAccount)?.id ??
    visible[0]?.id ??
    "cash"
  );
}
export function defaultCategoryId(f: Finance, type: "expense" | "income") {
  const preferred =
    type === "expense"
      ? f.prefs.defaultExpenseCategory
      : f.prefs.defaultIncomeCategory;
  const usable = f.categories.filter((c) => c.type === type && !c.hidden);
  return (
    usable.find((c) => c.id === preferred)?.id ?? usable[0]?.id ?? undefined
  );
}

// Categories nest one level: a parent is a visible-or-hidden top-level
// category of the same type, and a category with children cannot move under another.
export function parentProblem(
  f: Finance,
  category: { id: string; type: "expense" | "income" },
  parent: string | undefined,
) {
  if (!parent) return null;
  const target = findCategory(f, parent);
  if (!target) return "Choose an existing category.";
  if (target.id === category.id) return "A category can't contain itself.";
  if (target.parent) return "Subcategories can't contain categories.";
  if (target.type !== category.type)
    return target.type === "income"
      ? "An expense category can't sit under an income category."
      : "An income category can't sit under an expense category.";
  if (f.categories.some((c) => c.parent === category.id))
    return "This category has subcategories, so it stays at the top level.";
  return null;
}
export function validParent(
  f: Finance,
  category: { id: string; type: "expense" | "income" },
  parent: string | undefined,
) {
  return parentProblem(f, category, parent) === null;
}

/** "Food › Groceries" for a subcategory, the name for a top-level one. */
export function categoryPath(f: Finance, id: string | null | undefined) {
  const category = findCategory(f, id);
  if (!category) return id === "fees" ? "Fees & charges" : "Uncategorised";
  const parent = category.parent ? findCategory(f, category.parent) : undefined;
  return parent ? parent.name + " › " + category.name : category.name;
}

export function categorySave(rows: Row[], value: CategoryValue): Row[] {
  const f = financeView(rows);
  const problem = parentProblem(f, value, value.parent);
  if (problem) throw Error(problem);
  const existing = findCategory(f, value.id);
  if (existing && existing.type !== value.type && f.entries.some((e) => e.value.category === value.id))
    throw Error("This category has transactions, so its type can't change.");
  return [categoryRow({ ...value, name: value.name.trim() })];
}

/** Hiding keeps every transaction and its label; the category leaves pickers. */
export function categoryHide(rows: Row[], id: string, hidden = true): Row[] {
  const f = financeView(rows);
  const category = findCategory(f, id);
  if (!category) throw Error("This category was deleted.");
  return [
    categoryRow({ ...category, hidden }),
    // Hiding a parent hides its subcategories too.
    ...(hidden
      ? f.categories
          .filter((c) => c.parent === id && !c.hidden)
          .map((c) => categoryRow({ ...c, hidden: true }))
      : []),
  ];
}

export function categoryMove(rows: Row[], id: string, toParent?: string): Row[] {
  const f = financeView(rows);
  const category = findCategory(f, id);
  if (!category) throw Error("This category was deleted.");
  const problem = parentProblem(f, category, toParent);
  if (problem) throw Error(problem);
  const { parent: _old, ...rest } = category;
  return [categoryRow(toParent ? { ...rest, parent: toParent } : rest)];
}

export function entryProblem(f: Finance, v: EntryValue) {
  if (!findAccount(f, v.account)) return "Choose an account.";
  if (v.type === "transfer") {
    if (!v.toAccount || !findAccount(f, v.toAccount)) return "Choose the account the money goes to.";
    if (v.toAccount === v.account) return "Choose a different account.";
  } else {
    const category = findCategory(f, v.category);
    if (!category) return "Choose a category.";
    if (category.type !== v.type)
      return "Choose " + (v.type === "income" ? "an income" : "an expense") + " category.";
  }
  return null;
}

export function entrySave(rows: Row[], value: EntryValue, id: string): Row[] {
  const f = financeView(rows);
  const problem = entryProblem(f, value);
  if (problem) throw Error(problem);
  const stored = rows.find((r) => r.kind === "expenses.entry" && r.id === id);
  if (stored?.deleted) throw Error("This transaction was deleted.");
  return [entryRow(id, cleanEntry(value))];
}

/** Trims text, de-duplicates tags case-insensitively and drops fields a type doesn't use. */
export function cleanEntry(value: EntryValue): EntryValue {
  const seen = new Set<string>();
  const tags = value.tags
    .map((t) => t.trim())
    .filter((t) => {
      const key = t.toLocaleLowerCase();
      if (!t || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  const base = {
    ...value,
    title: value.title.trim(),
    note: value.note.trim(),
    tags,
  };
  if (value.type === "transfer") {
    const { category: _c, ...rest } = base;
    return { ...rest, feeCategory: value.fee ? (value.feeCategory ?? "fees") : undefined };
  }
  const { toAccount: _t, feeCategory: _f, ...rest } = base;
  return { ...rest, fee: 0 };
}

/** A copy of an entry dated today, ready to save as a new transaction. */
export function duplicateValue(entry: Entry, today: string): EntryValue {
  const { recurring: _r, importKey: _i, receipts: _p, ...value } = entry.value;
  return { ...value, date: today, receipts: [] };
}

export function preferencesPatch(
  rows: Row[],
  patch: Partial<PreferencesValue>,
): Row[] {
  const f = financeView(rows);
  const changes = [preferencesRow({ ...f.prefs, ...patch })];
  const currency = patch.currency;
  if (!currency || currency === f.prefs.currency) return changes;

  // Relabel, never exchange. A change in decimal places also requires a change
  // in stored units. Build the whole transaction before allowing any writes.
  const digits = minorDigits(currency);
  for (const row of rows) {
    if (row.deleted || (row.kind !== "expenses.entry" && row.kind !== "expenses.account")) continue;
    const diff = digits - minorDigits(row.value.currency);
    if (!diff) continue;
    const factor = 10 ** Math.abs(diff);
    const scale = (amount: number) => {
      const next = diff > 0 ? amount * factor : amount / factor;
      if (!Number.isInteger(next))
        throw Error("Switching to " + currency + " would require rounding saved amounts. Choose another currency.");
      if (Math.abs(next) > maxMinor)
        throw Error("A saved amount would exceed the limit for " + currency + ".");
      return next;
    };
    if (row.kind === "expenses.entry") {
      const v = row.value;
      changes.push(entryRow(row.id, { ...v, currency, amount: scale(v.amount), fee: scale(v.fee) }));
    } else {
      const { card, loan, opening } = row.value;
      changes.push(accountRow({
        ...row.value,
        currency,
        opening: scale(opening),
        card: card && {
          ...card,
          limit: card.limit === undefined ? undefined : scale(card.limit),
          minimumFloor: scale(card.minimumFloor),
        },
        loan: loan && { ...loan, principal: scale(loan.principal), emi: scale(loan.emi) },
      }));
    }
  }
  return changes;
}

/** Tags used before, most frequent first. */
export function knownTags(f: Finance) {
  const counts = new Map<string, { tag: string; count: number }>();
  for (const e of f.entries)
    for (const tag of e.value.tags) {
      const key = tag.toLocaleLowerCase();
      const item = counts.get(key) ?? { tag, count: 0 };
      item.count++;
      counts.set(key, item);
    }
  return [...counts.values()]
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag))
    .map((t) => t.tag);
}
