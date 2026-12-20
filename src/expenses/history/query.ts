import { categoryPath } from "../changes";
import {
  entryCategory,
  findAccount,
  findCategory,
  type Entry,
  type EntryPredicate,
  type Finance,
} from "../ledger";
import { amountInput, minorDigits } from "../money";
import type { EntryType, PaymentMethodId } from "../records";

export type EntryFilter = {
  text?: string;
  types?: EntryType[];
  /** A parent id matches its subcategories too. */
  categories?: string[];
  /** Matches the account or, for transfers, the destination. */
  accounts?: string[];
  methods?: PaymentMethodId[];
  tags?: string[];
  from?: string;
  through?: string;
  min?: number;
  max?: number;
};
export type EntrySort = {
  by: "date" | "amount" | "category" | "account";
  dir: "asc" | "desc";
};

const fold = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase();

/** Words a search can find: title, note, tags, category, accounts and the amount. */
function searchText(f: Finance, e: Entry) {
  const v = e.value;
  const currency = f.prefs.currency;
  return fold(
    [
      v.title,
      v.note,
      ...v.tags,
      v.type === "transfer" ? "transfer" : categoryPath(f, v.category),
      findAccount(f, v.account)?.name ?? "",
      findAccount(f, v.toAccount)?.name ?? "",
      amountInput(v.amount, currency),
      (v.amount / 10 ** minorDigits(currency)).toFixed(minorDigits(currency)),
    ].join("\n"),
  );
}

/** A predicate for one filter, usable with ledger totals. */
export function matcher(f: Finance, filter: EntryFilter): EntryPredicate {
  const words = fold(filter.text ?? "")
    .replace(/,/g, "")
    .split(/\s+/)
    .filter(Boolean);
  const categories = filter.categories?.length
    ? new Set(
        f.categories
          .filter(
            (c) =>
              filter.categories!.includes(c.id) ||
              (c.parent !== undefined && filter.categories!.includes(c.parent)),
          )
          .map((c) => c.id)
          .concat(filter.categories),
      )
    : null;
  const tags = filter.tags?.length ? new Set(filter.tags.map(fold)) : null;
  const cache = new Map<string, string>();
  return (e) => {
    const v = e.value;
    if (filter.types?.length && !filter.types.includes(v.type)) return false;
    if (categories) {
      const id = entryCategory(e);
      if (!id || !categories.has(id)) return false;
    }
    if (
      filter.accounts?.length &&
      !filter.accounts.includes(v.account) &&
      !(v.toAccount && filter.accounts.includes(v.toAccount))
    )
      return false;
    if (filter.methods?.length && !(v.method && filter.methods.includes(v.method))) return false;
    if (tags && !v.tags.some((t) => tags.has(fold(t)))) return false;
    if (filter.from && v.date < filter.from) return false;
    if (filter.through && v.date > filter.through) return false;
    if (filter.min !== undefined && v.amount < filter.min) return false;
    if (filter.max !== undefined && v.amount > filter.max) return false;
    if (words.length) {
      let text = cache.get(e.id);
      if (text === undefined) cache.set(e.id, (text = searchText(f, e)));
      if (!words.every((w) => text!.includes(w))) return false;
    }
    return true;
  };
}

export function queryEntries(f: Finance, filter: EntryFilter, sort: EntrySort): Entry[] {
  const found = f.entries.filter(matcher(f, filter));
  // f.entries is newest first; every other sort is stable on that order.
  if (sort.by === "date") return sort.dir === "desc" ? found : found.reverse();
  const key = (e: Entry): number | string =>
    sort.by === "amount"
      ? e.value.amount
      : sort.by === "category"
        ? e.value.type === "transfer"
          ? "Transfer"
          : categoryPath(f, e.value.category)
        : (findAccount(f, e.value.account)?.name ?? "");
  const sign = sort.dir === "asc" ? 1 : -1;
  return found
    .map((e, i) => ({ e, i, k: key(e) }))
    .sort((a, b) => {
      const diff =
        typeof a.k === "number" && typeof b.k === "number"
          ? a.k - b.k
          : String(a.k).localeCompare(String(b.k));
      return diff * sign || a.i - b.i;
    })
    .map((x) => x.e);
}

export type EntryGroup = { date: string; income: number; expense: number; items: Entry[] };
function groupBy(entries: Entry[], key: (e: Entry) => string): EntryGroup[] {
  const groups: EntryGroup[] = [];
  const byKey = new Map<string, EntryGroup>();
  for (const e of entries) {
    const k = key(e);
    let group = byKey.get(k);
    if (!group) {
      group = { date: k, income: 0, expense: 0, items: [] };
      byKey.set(k, group);
      groups.push(group);
    }
    group.items.push(e);
    if (e.value.type === "income") group.income += e.value.amount;
    else if (e.value.type === "expense") group.expense += e.value.amount;
    else group.expense += e.value.fee;
  }
  return groups;
}
export const groupByDay = (entries: Entry[]) => groupBy(entries, (e) => e.value.date);
export const groupByMonth = (entries: Entry[]) => groupBy(entries, (e) => e.value.date.slice(0, 7));

export function activeFilterCount(filter: EntryFilter) {
  return [
    filter.types?.length,
    filter.categories?.length,
    filter.accounts?.length,
    filter.methods?.length,
    filter.tags?.length,
    filter.from || filter.through,
    filter.min !== undefined || filter.max !== undefined,
  ].filter(Boolean).length;
}
export function filterProblem(filter: EntryFilter) {
  if (filter.min !== undefined && filter.max !== undefined && filter.min > filter.max)
    return "Minimum must not be more than maximum.";
  if (filter.from && filter.through && filter.from > filter.through)
    return "Start date must be on or before end date.";
  return null;
}
/** Readable chips for the active filters. */
export function filterLabels(f: Finance, filter: EntryFilter) {
  const labels: string[] = [];
  for (const t of filter.types ?? []) labels.push(t[0].toUpperCase() + t.slice(1));
  for (const id of filter.categories ?? []) labels.push(findCategory(f, id) ? categoryPath(f, id) : id);
  for (const id of filter.accounts ?? []) labels.push(findAccount(f, id)?.name ?? "Deleted account");
  for (const tag of filter.tags ?? []) labels.push("#" + tag);
  return labels;
}
