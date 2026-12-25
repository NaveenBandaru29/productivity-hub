import { useState, type ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { spacing, typography } from "../../hub/design";
import { formatDate } from "../../hub/format-date";
import { Picker } from "../../hub/picker";
import { Btn, ChipRow, EmptyState, Panel, run, useColors } from "../../hub/ui";
import { savePreferences } from "../actions";
import { Amount } from "../amount";
import { categoryPath } from "../changes";
import { GroupedBars } from "../charts/bars";
import { Donut, type Slice } from "../charts/donut";
import { otherGray } from "../charts/palette";
import { EntryActions } from "../history/entry-actions";
import { EntryRow } from "../history/entry-row";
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
import { openEntry, openFinance } from "../navigation";
import {
  periodLabel,
  periodNames,
  periodPresets,
  periodRange,
  periodSeries,
  seriesLabel,
  type PeriodPreset,
} from "../periods";
import { SkyButton, SkyFigure } from "../../hub/sky";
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

/** Everything the person has, on the sky above the terraces. */
export function BalanceHero({ f, today }: { f: Finance; today: string }) {
  const money = useMoney();
  const { net } = netWorth(f, today);
  const hidden = f.prefs.hideAmounts;
  return (
    <>
      <SkyFigure
        value={net}
        format={(minor) => money(minor)}
        detail={"Total balance on " + formatDate(today)}
      />
      <SkyButton
        icon={hidden ? "eye" : "eyeOff"}
        title={hidden ? "Show amounts" : "Hide amounts"}
        onPress={() => run(() => savePreferences({ hideAmounts: !hidden }))}
      />
    </>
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
  const recent = f.entries.filter((e) => e.value.date <= today).slice(0, 5);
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
      </View>
    );
  return (
    <View style={{ gap: spacing.lg }}>
      <ChipRow radio label="Period">
        {periodPresets.map((p) => (
          <Btn key={p} pill title={periodNames[p]} selected={preset === p} onPress={() => setPreset(p)} />
        ))}
      </ChipRow>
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
            <Amount count minor={sum.income} tone="income" />
          </Stat>
          <Stat label="Expense">
            <Amount count minor={sum.expense} tone="expense" />
          </Stat>
          <Stat label="Net">
            <Amount count minor={sum.net} tone="auto" sign />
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
      {menu && <EntryActions f={f} entry={menu} close={() => setMenu(null)} />}
    </View>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  stats: { flexDirection: "row", flexWrap: "wrap", gap: spacing.lg },
  stat: { flexGrow: 1, flexShrink: 1, flexBasis: "auto", minWidth: 110, gap: 2 },
});
