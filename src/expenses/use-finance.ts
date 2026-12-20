import { useHub } from "../hub/storage";
import { financeView, type Finance } from "./ledger";
import { formatMoney } from "./money";
import type { PreferencesValue } from "./records";

/** The finance view of the hub rows; memoized per rows snapshot. */
export function useFinance(): Finance {
  return useHub((s) => financeView(s.rows));
}
export function useFinancePrefs(): PreferencesValue {
  return useHub((s) => financeView(s.rows).prefs);
}
/** Formats minor units with the app currency, grouping and Hide amounts setting. */
export function useMoney() {
  const prefs = useFinancePrefs();
  return (minor: number, opts: { sign?: boolean } = {}) =>
    formatMoney(minor, prefs, {
      sign: opts.sign,
      hidden: prefs.hideAmounts,
    });
}
