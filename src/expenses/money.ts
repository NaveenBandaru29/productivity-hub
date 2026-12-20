import { maxMinor } from "./records";

export type MoneyFormat = { currency: string; grouping: "indian" | "international" };

const digitsCache = new Map<string, number>();
/** Minor-unit exponent of an ISO 4217 currency (INR 2, JPY 0). */
export function minorDigits(currency: string) {
  let digits = digitsCache.get(currency);
  if (digits === undefined) {
    try {
      digits = new Intl.NumberFormat("en", { style: "currency", currency })
        .resolvedOptions().maximumFractionDigits ?? 2;
    } catch {
      digits = 2;
    }
    digitsCache.set(currency, digits);
  }
  return digits;
}

const symbolCache = new Map<string, string>();
export function currencySymbol(currency: string) {
  let symbol = symbolCache.get(currency);
  if (symbol === undefined) {
    try {
      symbol =
        new Intl.NumberFormat("en-IN", {
          style: "currency",
          currency,
          currencyDisplay: "narrowSymbol",
        })
          .formatToParts(0)
          .find((part) => part.type === "currency")?.value ?? currency;
    } catch {
      symbol = currency;
    }
    symbolCache.set(currency, symbol);
  }
  return symbol;
}

/**
 * Reads a typed amount into integer minor units without floating point.
 * Commas and spaces are grouping only. Returns null for anything that is not
 * a positive amount with at most the currency's decimal places.
 */
export function parseAmount(input: string, currency: string) {
  const text = input.replace(/[,\s]/g, "");
  const match = /^(\d{0,12})(?:\.(\d*))?$/.exec(text);
  if (!match || (!match[1] && !match[2])) return null;
  const digits = minorDigits(currency);
  const fraction = match[2] ?? "";
  if (fraction.length > digits) return null;
  const minor =
    Number(match[1] || "0") * 10 ** digits +
    Number(fraction.padEnd(digits, "0") || "0");
  return minor > 0 && minor <= maxMinor ? minor : null;
}

/** Minor units as plain editable text: 1250 → "12.5", 1200 → "12". */
export function amountInput(minor: number, currency: string) {
  const digits = minorDigits(currency);
  const unit = 10 ** digits;
  const whole = String(Math.floor(minor / unit));
  const fraction = String(minor % unit)
    .padStart(digits, "0")
    .replace(/0+$/, "");
  return whole + (fraction ? "." + fraction : "");
}

const groupers = {
  indian: new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }),
  international: new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }),
};
export function formatMoney(
  minor: number,
  prefs: MoneyFormat,
  opts: { sign?: boolean; hidden?: boolean } = {},
) {
  if (opts.hidden) return "••••";
  const digits = minorDigits(prefs.currency);
  const unit = 10 ** digits;
  const size = Math.abs(minor);
  const whole = groupers[prefs.grouping].format(Math.floor(size / unit));
  const fraction = digits
    ? "." + String(size % unit).padStart(digits, "0")
    : "";
  const sign = minor < 0 ? "-" : opts.sign && minor > 0 ? "+" : "";
  return sign + currencySymbol(prefs.currency) + whole + fraction;
}

/** A share in integer tenths of a percent, rounded half-up (1/3 → 333). */
export function percent(part: number, whole: number) {
  if (!whole) return 0;
  const scaled = (part * 1000) / whole;
  return Math.sign(scaled) * Math.floor(Math.abs(scaled) + 0.5);
}

/** Tenths of a percent as text: 333 → "33.3%". */
export function percentText(tenths: number) {
  return (tenths / 10).toFixed(tenths % 10 ? 1 : 0) + "%";
}
