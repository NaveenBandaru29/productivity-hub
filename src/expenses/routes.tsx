import { useLocalSearchParams } from "expo-router";
import { Btn, Page, useNow } from "../hub/ui";
import { dayKey } from "../reminders/model";
import { AccountDetail, AccountUnavailable } from "./accounts/detail";
import { AccountEditor } from "./accounts/editor";
import { EntryEditor, type EntryParams } from "./entry-editor";
import { closeFinanceRoute } from "./navigation";
import { useFinance } from "./use-finance";

export function EntryRoute() {
  const params = useLocalSearchParams<EntryParams>();
  const f = useFinance();
  const today = dayKey(useNow());
  const existing = params.id ? f.entries.find((e) => e.id === params.id) : undefined;
  if (params.id && !existing)
    return (
      <Page narrow title="Transaction unavailable" description="This transaction was deleted." onBack={closeFinanceRoute}>
        <Btn title="Back to Finance" onPress={closeFinanceRoute} />
      </Page>
    );
  // A new key resets the form when the same route opens another entry.
  const key = [params.id, params.duplicate, params.type, params.date, params.account].join("|");
  return <EntryEditor key={key} f={f} params={params} today={today} existing={existing} />;
}

export function AccountRoute() {
  const params = useLocalSearchParams<{ id?: string; edit?: string }>();
  const f = useFinance();
  const today = dayKey(useNow());
  const account = params.id ? f.accounts.find((a) => a.id === params.id) : undefined;
  if (params.id && !account) return <AccountUnavailable />;
  if (!account || params.edit) return <AccountEditor key={params.id ?? "new"} f={f} account={account} />;
  return <AccountDetail f={f} account={account} today={today} />;
}
