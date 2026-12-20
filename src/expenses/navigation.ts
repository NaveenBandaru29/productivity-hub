import { router } from "expo-router";

export type FinanceSection = "overview" | "transactions" | "accounts";

export function openEntry(
  params: {
    id?: string;
    type?: "expense" | "income" | "transfer";
    date?: string;
    account?: string;
    duplicate?: string;
  } = {},
) {
  router.push({ pathname: "/expenses/entry", params });
}
export function openAccount(params: { id?: string; edit?: "1" } = {}) {
  router.push({ pathname: "/expenses/account", params });
}
/** Opens a Finance section, optionally with History filters such as a category. */
export function openFinance(
  section: FinanceSection,
  params: Record<string, string> = {},
) {
  router.push({ pathname: "/expenses", params: { section, ...params } });
}
export function closeFinanceRoute() {
  if (router.canGoBack()) router.back();
  else router.replace("/expenses");
}
