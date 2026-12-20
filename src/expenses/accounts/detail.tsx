import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { spacing, typography } from "../../hub/design";
import { Btn, EmptyState, Page, Panel, useColors } from "../../hub/ui";
import { HeaderControl } from "../../reminders/reminder-controls";
import { Amount } from "../amount";
import { EntryActions } from "../history/entry-actions";
import { EntryRow } from "../history/entry-row";
import { ColorTile } from "../icons";
import { balances, type Account, type Entry, type Finance } from "../ledger";
import { closeFinanceRoute, openAccount, openEntry } from "../navigation";
import { periodLabel, periodRange } from "../periods";
import { accountFlow, accountTypeLabels } from "./model";

const page = 40;

export function AccountDetail({
  f,
  account,
  today,
}: {
  f: Finance;
  account: Account;
  today: string;
}) {
  const c = useColors();
  const [shown, setShown] = useState(page);
  const [menu, setMenu] = useState<Entry | null>(null);
  const balance = balances(f, today).get(account.id) ?? 0;
  const month = periodRange("month", today, f.prefs);
  const flow = accountFlow(f, account.id, month);
  const history = f.entries.filter(
    (e) => e.value.account === account.id || e.value.toAccount === account.id,
  );
  const scheduled = history
    .filter((e) => e.value.date > today)
    .reduce(
      (sum, e) =>
        sum +
        (e.value.type === "income" || e.value.toAccount === account.id
          ? e.value.amount
          : -(e.value.amount + e.value.fee)),
      0,
    );
  return (
    <Page
      compact
      title={account.name}
      eyebrow={"Finance · " + accountTypeLabels[account.type]}
      onBack={closeFinanceRoute}
      headerAction={
        <HeaderControl
          label={"Edit " + account.name}
          icon="edit"
          onPress={() => openAccount({ id: account.id, edit: "1" })}
        />
      }
    >
      <Panel tinted>
        <View style={styles.line}>
          <ColorTile icon={account.icon} color={account.color} size={44} />
          <View style={{ flex: 1 }}>
            <Text style={[typography.eyebrow, { color: c.muted }]}>CURRENT BALANCE</Text>
            <Amount minor={balance} tone={balance < 0 ? "expense" : "plain"} style={typography.metric} />
          </View>
        </View>
        {scheduled !== 0 && (
          <Text style={[typography.caption, { color: c.muted }]}>
            Scheduled entries will change this by{" "}
            <Amount minor={scheduled} sign style={typography.caption} />.
          </Text>
        )}
        <Text style={[typography.label, { color: c.muted }]}>{periodLabel(month)}</Text>
        <View style={styles.split}>
          <View style={styles.cell}>
            <Text style={[typography.caption, { color: c.muted }]}>Income</Text>
            <Amount minor={flow.income} tone="income" />
          </View>
          <View style={styles.cell}>
            <Text style={[typography.caption, { color: c.muted }]}>Expense</Text>
            <Amount minor={flow.expense} tone="expense" />
          </View>
          <View style={styles.cell}>
            <Text style={[typography.caption, { color: c.muted }]}>Transfers in / out</Text>
            <Text style={[typography.bodyStrong, { color: c.fg }]}>
              <Amount minor={flow.transfersIn} /> / <Amount minor={flow.transfersOut} />
            </Text>
          </View>
        </View>
        <Btn
          title="Add transaction"
          icon="plus"
          primary
          onPress={() => openEntry({ account: account.id })}
        />
      </Panel>
      {history.length === 0 ? (
        <Panel>
          <EmptyState
            icon="wallet"
            title="No transactions yet"
            description={"Expenses, income and transfers that use " + account.name + " appear here."}
          />
        </Panel>
      ) : (
        <Panel title="History">
          {history.slice(0, shown).map((entry) => (
            <EntryRow
              key={entry.id}
              f={f}
              entry={entry}
              today={today}
              showDate
              onPress={() => openEntry({ id: entry.id })}
              onLongPress={() => setMenu(entry)}
            />
          ))}
          {history.length > shown && (
            <Btn title="Show more" quiet icon="down" onPress={() => setShown(shown + page)} />
          )}
        </Panel>
      )}
      {menu && <EntryActions f={f} entry={menu} close={() => setMenu(null)} />}
    </Page>
  );
}

export function AccountUnavailable() {
  return (
    <Page narrow title="Account unavailable" description="This account was deleted." onBack={closeFinanceRoute}>
      <Btn title="Back to Finance" onPress={closeFinanceRoute} />
    </Page>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  split: { flexDirection: "row", gap: spacing.lg, flexWrap: "wrap" },
  cell: { flex: 1, minWidth: 110, gap: 2 },
});
