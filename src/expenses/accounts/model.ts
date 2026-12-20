import {
  accountClass,
  balances,
  type Account,
  type DateRange,
  type Finance,
  totals,
} from "../ledger";
import type { AccountType } from "../records";

export const accountTypeLabels: Record<AccountType, string> = {
  cash: "Cash",
  bank: "Bank account",
  savings: "Savings account",
  current: "Current account",
  credit_card: "Credit card",
  wallet: "Wallet",
  upi: "UPI",
  investment: "Investment",
  fixed_deposit: "Fixed deposit",
  loan: "Loan",
  asset: "Asset",
  other: "Other",
};
export const accountTypeIcons: Record<AccountType, string> = {
  cash: "wallet",
  bank: "bank",
  savings: "savings",
  current: "building",
  credit_card: "card",
  wallet: "wallet",
  upi: "phone",
  investment: "chart",
  fixed_deposit: "lock",
  loan: "loan",
  asset: "gem",
  other: "other",
};

export type AccountLine = { account: Account; balance: number };
export type AccountGroup = {
  kind: "asset" | "liability";
  title: string;
  accounts: AccountLine[];
  /** Sum of balances in the group (liabilities are negative). */
  total: number;
};

/**
 * Visible accounts split into Assets and Liabilities with their current
 * balances. Hidden and archived accounts stay out of the list; their entries
 * stay in history.
 */
export function accountGroups(f: Finance, asOf: string, showHidden = false) {
  const b = balances(f, asOf);
  const groups: AccountGroup[] = [
    { kind: "asset", title: "Assets", accounts: [], total: 0 },
    { kind: "liability", title: "Liabilities", accounts: [], total: 0 },
  ];
  for (const account of f.accounts) {
    if (!showHidden && (account.hidden || account.archived)) continue;
    const balance = b.get(account.id) ?? 0;
    const group = groups[accountClass(account.type) === "asset" ? 0 : 1];
    group.accounts.push({ account, balance });
    if (account.includeInTotal) group.total += balance;
  }
  return groups;
}

/** Income and expense of one account in a range (transfers in or out show separately). */
export function accountFlow(f: Finance, id: string, range: DateRange) {
  const touches = (e: Finance["entries"][number]) =>
    e.value.account === id || e.value.toAccount === id;
  const base = totals(f, range, (e) => e.value.account === id && e.value.type !== "transfer");
  let transfersIn = 0;
  let transfersOut = 0;
  for (const e of f.entries) {
    if (e.value.type !== "transfer" || !touches(e)) continue;
    if (e.value.date < range.from || e.value.date > range.through) continue;
    if (e.value.toAccount === id) transfersIn += e.value.amount;
    if (e.value.account === id) transfersOut += e.value.amount + e.value.fee;
  }
  return { income: base.income, expense: base.expense, transfersIn, transfersOut };
}
