import { useState, type ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { spacing, typography } from "../../hub/design";
import { formatDate } from "../../hub/format-date";
import { Picker } from "../../hub/picker";
import { Touch } from "../../hub/motion";
import { Btn, EmptyState, Panel, useColors } from "../../hub/ui";
import { savePreferences } from "../actions";
import { Amount } from "../amount";
import { accountGroups } from "../accounts/model";
import { categoryPath } from "../changes";
import { GroupedBars } from "../charts/bars";
import { Donut, type Slice } from "../charts/donut";
import { TrendLine } from "../charts/line";
import { otherGray } from "../charts/palette";
import { EntryActions } from "../history/entry-actions";
import { EntryRow } from "../history/entry-row";
import { ColorTile } from "../icons";
import {
  byCategory,
  findCategory,
  netWorth,
  totals,
  type DateRange,
  type Entry,
  type Finance,
} from "../ledger";
import { percentText } from "../money";
import { openAccount, openEntry, openFinance } from "../navigation";
import {
  periodLabel,
  periodNames,
  periodPresets,
  periodRange,
  periodSeries,
  seriesLabel,
  type PeriodPreset,
} from "../periods";
import { useMoney } from "../use-finance";

function Stat({ label, children }: { label: string; children: ReactNode }) {
  const c = useColors();
  return (
    <View style={styles.stat}>
      <Text style={[typography.caption, { color: c.muted }]}>{label}</Text>
      {children}
    </View>
  );
}

export function OverviewSection({ f, today }: { f: Finance; today: string }) {
  const c = useColors();
  const money = useMoney();
  const [preset, setPreset] = useState<PeriodPreset>("month");
  const [custom, setCustom] = useState<DateRange>(() => ({
    from: periodRange("month", today, f.prefs).from,
    through: today,
  }));
  const [menu, setMenu] = useState<Entry | null>(null);
  const range = periodRange(preset, today, f.prefs, custom);
  const sum = totals(f, range);
  const worth = netWorth(f, today);
  const categories = byCategory(f, range, "expense", "top");
  const slices: Slice[] = categories.map((x) => ({
    key: x.category,
    label: categoryPath(f, x.category),
    amount: x.amount,
    color: findCategory(f, x.category)?.color ?? (c.dark ? otherGray.dark : otherGray.light),
  }));
  const series = periodSeries(preset, today, f.prefs, 6, custom).map((r) => {
    const t = totals(f, r);
    return { key: r.from, label: seriesLabel(preset, r), values: [t.income, t.expense] };
  });
  const months = periodSeries("month", today, f.prefs, 6).map((r) => ({
    key: r.from,
    label: seriesLabel("month", r),
    value: totals(f, r).expense,
  }));
  const recent = f.entries.filter((e) => e.value.date <= today).slice(0, 5);
  const accounts = accountGroups(f, today).flatMap((g) => g.accounts);
  const hidden = f.prefs.hideAmounts;
  if (f.entries.length === 0)
    return (
      <View style={{ gap: spacing.lg }}>
        <Panel>
          <EmptyState
            icon="wallet"
            title="Add your first transaction"
            description="Log an expense, income or a transfer between accounts. Overview fills in from what you add."
            action={<Btn title="Add transaction" icon="plus" primary onPress={() => openEntry()} />}
          />
        </Panel>
        <AccountsCard accounts={accounts} />
      </View>
    );
  return (
    <View style={{ gap: spacing.lg }}>
      <Panel tinted>
        <View style={styles.row}>
          <Text style={[typography.eyebrow, { color: c.muted, flex: 1 }]}>TOTAL BALANCE</Text>
          <Btn
            title={hidden ? "Show amounts" : "Hide amounts"}
            icon={hidden ? "eye" : "eyeOff"}
            iconOnly
            quiet
            onPress={() => savePreferences({ hideAmounts: !hidden })}
          />
        </View>
        <Amount minor={worth.net} style={typography.displayWide} />
        <Text style={[typography.caption, { color: c.muted }]}>
          Accounts included in total, as of {formatDate(today)}. Scheduled entries are left out.
        </Text>
      </Panel>
      <View accessibilityRole="radiogroup" accessibilityLabel="Period" style={styles.chips}>
        {periodPresets.map((p) => (
          <Btn key={p} pill title={periodNames[p]} selected={preset === p} onPress={() => setPreset(p)} />
        ))}
      </View>
      {preset === "custom" && (
        <View style={styles.chips}>
          <Picker
            compact
            mode="date"
            dateLabel="Custom period start"
            value={custom.from}
            onChange={(from) => setCustom({ ...custom, from })}
            pill={{ title: "From " + formatDate(custom.from), selected: true }}
          />
          <Picker
            compact
            mode="date"
            dateLabel="Custom period end"
            value={custom.through}
            onChange={(through) => setCustom({ ...custom, through })}
            pill={{ title: "To " + formatDate(custom.through), selected: true }}
          />
        </View>
      )}
      <Panel>
        <Text accessibilityRole="header" style={[typography.subheading, { color: c.fg }]}>
          {periodLabel(range)}
        </Text>
        <View style={styles.stats}>
          <Stat label="Income">
            <Amount minor={sum.income} tone="income" />
          </Stat>
          <Stat label="Expense">
            <Amount minor={sum.expense} tone="expense" />
          </Stat>
          <Stat label="Net">
            <Amount minor={sum.net} tone="auto" sign />
          </Stat>
          <Stat label="Savings rate">
            <Text style={[typography.bodyStrong, { color: c.fg }]}>
              {hidden ? "••••" : sum.savingsRate === null ? "—" : percentText(sum.savingsRate)}
            </Text>
          </Stat>
        </View>
      </Panel>
      <Panel title="Income vs expense">
        {series.some((g) => g.values[0] || g.values[1]) ? (
          <GroupedBars
            key={preset + range.from}
            groups={series}
            series={["Income", "Expense"]}
            format={(m) => money(m)}
          />
        ) : (
          <Text style={[typography.caption, { color: c.muted }]}>No income or expenses in these periods.</Text>
        )}
      </Panel>
      <Panel title="Spending by category">
        {slices.length ? (
          <Donut
            key={range.from + range.through}
            slices={slices}
            title="Spent"
            format={(m) => money(m)}
            onOpen={(key) =>
              openFinance("transactions", { category: key, from: range.from, through: range.through })
            }
          />
        ) : (
          <Text style={[typography.caption, { color: c.muted }]}>No spending in {periodLabel(range)}.</Text>
        )}
      </Panel>
      <Panel title="Monthly spending">
        {months.some((m) => m.value) ? (
          <TrendLine points={months} name="Spent" format={(m) => money(m)} />
        ) : (
          <Text style={[typography.caption, { color: c.muted }]}>No spending in the last six months.</Text>
        )}
      </Panel>
      <Panel title="Recent transactions">
        {recent.length ? (
          recent.map((e) => (
            <EntryRow
              key={e.id}
              f={f}
              entry={e}
              today={today}
              showDate
              onPress={() => openEntry({ id: e.id })}
              onLongPress={() => setMenu(e)}
            />
          ))
        ) : (
          <Text style={[typography.caption, { color: c.muted }]}>Only scheduled transactions so far.</Text>
        )}
        <Btn title="All transactions" icon="arrow" quiet onPress={() => openFinance("transactions")} />
      </Panel>
      <AccountsCard accounts={accounts} />
      {menu && <EntryActions f={f} entry={menu} close={() => setMenu(null)} />}
    </View>
  );
}

function AccountsCard({ accounts }: { accounts: ReturnType<typeof accountGroups>[number]["accounts"] }) {
  const c = useColors();
  return (
    <Panel title="Account balances">
      {accounts.length === 0 ? (
        <Text style={[typography.caption, { color: c.muted }]}>No visible accounts.</Text>
      ) : (
        accounts.map(({ account, balance }) => (
          <Touch
            key={account.id}
            accessibilityRole="button"
            accessibilityLabel={"Open " + account.name}
            onPress={() => openAccount({ id: account.id })}
            style={styles.account}
          >
            <ColorTile icon={account.icon} color={account.color} size={32} />
            <Text style={[typography.body, { color: c.fg, flex: 1 }]} numberOfLines={1}>
              {account.name}
            </Text>
            <Amount minor={balance} tone={balance < 0 ? "expense" : "plain"} />
          </Touch>
        ))
      )}
      <Btn title="Manage accounts" icon="arrow" quiet onPress={() => openFinance("accounts")} />
    </Panel>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  stats: { flexDirection: "row", flexWrap: "wrap", gap: spacing.lg },
  stat: { flex: 1, minWidth: 110, gap: 2 },
  account: { flexDirection: "row", alignItems: "center", gap: spacing.md, minHeight: 44 },
});
