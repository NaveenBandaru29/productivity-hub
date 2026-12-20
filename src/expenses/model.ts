import type { Row } from "../hub/backup";
import { dayKey, localDay } from "../reminders/model";
import { maxMinor } from "./records";

export type Expense = Extract<Row, { kind: "expenses.entry" }>;

// Parse the two decimal places separately so no floating point rupees enter storage.
// Kept for INR callers; new code uses parseAmount in money.ts.
export function readPaise(input: string) {
  const match = /^(\d{0,9})(?:\.(\d{0,2}))?$/.exec(input.trim());
  if (!match) return null;
  const amount =
    Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  return amount > 0 && amount <= maxMinor ? amount : null;
}

export function amountText(paise: number) {
  return (
    String(Math.floor(paise / 100)) +
    (paise % 100 ? "." + String(paise % 100).padStart(2, "0") : "")
  );
}

const grouping = new Intl.NumberFormat("en-IN");
export function money(paise: number) {
  const [whole, fraction] = amountText(paise).split(".");
  return (
    "₹" + grouping.format(Number(whole)) + (fraction ? "." + fraction : "")
  );
}

export function shiftMonth(month: string, by: number) {
  const day = localDay(month + "-01");
  day.setMonth(day.getMonth() + by);
  return dayKey(day).slice(0, 7);
}
