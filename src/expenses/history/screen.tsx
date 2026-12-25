import { useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { spacing, typography } from "../../hub/design";
import { formatDate } from "../../hub/format-date";
import { Btn, EmptyState, Field, Panel, useColors } from "../../hub/ui";
import { localDay } from "../../reminders/model";
import { Choices } from "../../wellbeing/ui";
import { Amount } from "../amount";
import { totals, type Entry, type Finance } from "../ledger";
import { openEntry } from "../navigation";
import { EntryActions } from "./entry-actions";
import { EntryRow } from "./entry-row";
import { FilterSheet } from "./filter-sheet";
import {
  activeFilterCount,
  filterLabels,
  groupByDay,
  groupByMonth,
  matcher,
  queryEntries,
  type EntryFilter,
  type EntrySort,
} from "./query";

const pageSize = 30;
const views = [
  { value: "daily", label: "Daily" },
  { value: "monthly", label: "Monthly" },
] as const;

function monthTitle(key: string) {
  return localDay(key + "-01").toLocaleDateString("en-IN", { month: "long", year: "numeric" });
}

export function HistorySection({
  f,
  today,
  initial,
}: {
  f: Finance;
  today: string;
  initial: EntryFilter;
}) {
  const c = useColors();
  const [filter, setFilter] = useState<EntryFilter>(initial);
  const [sort, setSort] = useState<EntrySort>({ by: "date", dir: "desc" });
  const [view, setView] = useState<"daily" | "monthly">("daily");
  const [sheet, setSheet] = useState(false);
  const [menu, setMenu] = useState<Entry | null>(null);
  const [shown, setShown] = useState(pageSize);
  const found = useMemo(() => queryEntries(f, filter, sort), [f, filter, sort]);
  const sum = useMemo(
    () =>
      totals(
        f,
        { from: "0000-01-01", through: "9999-12-31" },
        matcher(f, filter),
      ),
    [f, filter],
  );
  // Grouping by day or month only reads naturally in date order.
  const grouped = sort.by === "date";
  const groups = grouped ? (view === "daily" ? groupByDay(found) : groupByMonth(found)) : null;
  const count = activeFilterCount(filter);
  const labels = filterLabels(f, filter);
  const row = (entry: Entry, showDate: boolean) => (
    <EntryRow
      key={entry.id}
      f={f}
      entry={entry}
      today={today}
      showDate={showDate}
      onPress={() => openEntry({ id: entry.id })}
      onLongPress={() => setMenu(entry)}
    />
  );
  return (
    <View style={{ gap: spacing.lg }}>
      <Field
        label="Search transactions"
        hideLabel
        placeholder="Search name, tag or amount"
        value={filter.text ?? ""}
        onChangeText={(text) => {
          setFilter({ ...filter, text: text || undefined });
          setShown(pageSize);
        }}
        returnKeyType="search"
      />
      <View style={styles.bar}>
        <View style={{ flex: 1, minWidth: 180 }}>
          <Choices options={views} value={view} onChange={setView} label="Group transactions" sliding />
        </View>
        <Btn
          title={count ? "Filters (" + count + ")" : "Filter and sort"}
          hint={count ? count + " filters active. Change filters and sort" : "Filter and sort"}
          icon="filter"
          selected={count > 0 || sort.by !== "date" || sort.dir !== "desc"}
          onPress={() => setSheet(true)}
        />
      </View>
      {(count > 0 || !!filter.text) && (
        <View style={styles.chips}>
          {labels.map((label) => (
            <Text key={label} style={[typography.caption, styles.chip, { color: c.fg, borderColor: c.border, backgroundColor: c.wash }]}>
              {label}
            </Text>
          ))}
          <Btn
            title="Clear filters"
            quiet
            icon="close"
            onPress={() => {
              setFilter({});
              setShown(pageSize);
            }}
          />
        </View>
      )}
      <Panel tinted>
        <View style={styles.sums}>
          <View style={styles.cell}>
            <Text style={[typography.caption, { color: c.muted }]}>Income</Text>
            <Amount minor={sum.income} tone="income" />
          </View>
          <View style={styles.cell}>
            <Text style={[typography.caption, { color: c.muted }]}>Expense</Text>
            <Amount minor={sum.expense} tone="expense" />
          </View>
          <View style={styles.cell}>
            <Text style={[typography.caption, { color: c.muted }]}>Net</Text>
            <Amount minor={sum.net} tone="auto" sign />
          </View>
        </View>
        <Text style={[typography.caption, { color: c.muted }]}>
          {found.length === 1 ? "1 transaction" : found.length + " transactions"}
        </Text>
      </Panel>
      {found.length === 0 ? (
        <Panel>
          <EmptyState
            icon={count || filter.text ? "search" : "wallet"}
            title={count || filter.text ? "No matching transactions" : "Add your first transaction"}
            description={
              count || filter.text
                ? "Change the search or clear filters to see more."
                : "Expenses, income and transfers you add appear here, newest first."
            }
            action={
              count || filter.text ? undefined : (
                <Btn title="Add transaction" icon="plus" primary onPress={() => openEntry()} />
              )
            }
          />
        </Panel>
      ) : groups ? (
        <>
          {groups.slice(0, shown).map((group) => (
            <Panel key={group.date}>
              <View style={styles.heading}>
                <Text accessibilityRole="header" style={[typography.subheading, { color: c.fg, flex: 1 }]}>
                  {view === "daily" ? formatDate(group.date) : monthTitle(group.date)}
                  {view === "daily" && group.date > today ? " · Scheduled" : ""}
                </Text>
                {group.income > 0 && <Amount minor={group.income} tone="income" sign style={typography.caption} />}
                {group.expense > 0 && <Amount minor={-group.expense} tone="expense" sign style={typography.caption} />}
              </View>
              {group.items.map((e) => row(e, view === "monthly"))}
            </Panel>
          ))}
          {groups.length > shown && (
            <Btn title="Show more" icon="down" quiet onPress={() => setShown(shown + pageSize)} />
          )}
        </>
      ) : (
        <Panel>
          {found.slice(0, shown * 5).map((e) => row(e, true))}
          {found.length > shown * 5 && (
            <Btn title="Show more" icon="down" quiet onPress={() => setShown(shown + pageSize)} />
          )}
        </Panel>
      )}
      {sheet && (
        <FilterSheet
          f={f}
          today={today}
          filter={filter}
          sort={sort}
          apply={(next, order) => {
            setFilter(next);
            setSort(order);
            setShown(pageSize);
          }}
          close={() => setSheet(false)}
        />
      )}
      {menu && <EntryActions f={f} entry={menu} close={() => setMenu(null)} />}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", alignItems: "center", gap: spacing.sm, flexWrap: "wrap" },
  chips: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing.xs },
  chip: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
  },
  sums: { flexDirection: "row", gap: spacing.lg, flexWrap: "wrap" },
  cell: { flexGrow: 1, flexShrink: 1, flexBasis: "auto", minWidth: 96, gap: 2 },
  heading: { flexDirection: "row", alignItems: "center", gap: spacing.sm, flexWrap: "wrap" },
});
