import { useState, type ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { ActionSheet, SheetField } from "../../hub/action-sheet";
import { spacing, typography } from "../../hub/design";
import { formatDate } from "../../hub/format-date";
import { Picker } from "../../hub/picker";
import { Btn, Row, useColors } from "../../hub/ui";
import { knownTags } from "../changes";
import { methodLabels } from "../entry-editor";
import type { Finance } from "../ledger";
import { amountInput, parseAmount } from "../money";
import { entryTypes, paymentMethods } from "../records";
import { filterProblem, type EntryFilter, type EntrySort } from "./query";

function Group({ label, children }: { label: string; children: ReactNode }) {
  const c = useColors();
  return (
    <View style={{ gap: spacing.sm }}>
      <Text style={[typography.label, { color: c.muted }]}>{label}</Text>
      <View accessibilityRole="group" accessibilityLabel={label} style={styles.wrap}>
        {children}
      </View>
    </View>
  );
}
function toggle<T>(list: T[] | undefined, item: T) {
  const next = list?.includes(item) ? list.filter((x) => x !== item) : [...(list ?? []), item];
  return next.length ? next : undefined;
}
const sortNames: Record<EntrySort["by"], string> = {
  date: "Date",
  amount: "Amount",
  category: "Category",
  account: "Account",
};

export function FilterSheet({
  f,
  today,
  filter,
  sort,
  apply,
  close,
}: {
  f: Finance;
  today: string;
  filter: EntryFilter;
  sort: EntrySort;
  apply: (filter: EntryFilter, sort: EntrySort) => void;
  close: () => void;
}) {
  const c = useColors();
  const currency = f.prefs.currency;
  const [draft, setDraft] = useState<EntryFilter>(filter);
  const [order, setOrder] = useState<EntrySort>(sort);
  const [min, setMin] = useState(filter.min ? amountInput(filter.min, currency) : "");
  const [max, setMax] = useState(filter.max ? amountInput(filter.max, currency) : "");
  const update = (patch: Partial<EntryFilter>) => setDraft((d) => ({ ...d, ...patch }));
  const minValue = min.trim() ? parseAmount(min, currency) : undefined;
  const maxValue = max.trim() ? parseAmount(max, currency) : undefined;
  const next: EntryFilter = {
    ...draft,
    min: minValue ?? undefined,
    max: maxValue ?? undefined,
  };
  const problem =
    minValue === null || maxValue === null
      ? "Enter amounts as numbers, such as 250 or 99.50."
      : filterProblem(next);
  const tags = knownTags(f);
  const topCategories = f.categories.filter((cat) => !cat.parent && !cat.hidden);
  return (
    <ActionSheet
      title="Filter and sort"
      closeLabel="Close filters"
      onClose={close}
      actions={
        <>
          {problem && (
            <Text accessibilityLiveRegion="polite" style={[typography.caption, { color: c.danger }]}>
              {problem}
            </Text>
          )}
          <Row>
            <Btn
              title="Apply filters"
              icon="check"
              primary
              disabled={!!problem}
              onPress={() => {
                apply(next, order);
                close();
              }}
            />
            <Btn
              title="Clear all"
              quiet
              onPress={() => {
                apply({ text: filter.text }, { by: "date", dir: "desc" });
                close();
              }}
            />
          </Row>
        </>
      }
    >
      <Group label="Type">
        {entryTypes.map((t) => (
          <Btn
            key={t}
            pill
            title={t[0].toUpperCase() + t.slice(1)}
            hint={"Type: " + t}
            selected={!!draft.types?.includes(t)}
            onPress={() => update({ types: toggle(draft.types, t) })}
          />
        ))}
      </Group>
      <Group label="Category">
        {topCategories.map((cat) => (
          <Btn
            key={cat.id}
            pill
            title={cat.name}
            hint={"Category: " + cat.name}
            selected={!!draft.categories?.includes(cat.id)}
            onPress={() => update({ categories: toggle(draft.categories, cat.id) })}
          />
        ))}
      </Group>
      <Group label="Account">
        {f.accounts.map((a) => (
          <Btn
            key={a.id}
            pill
            title={a.name}
            hint={"Account: " + a.name}
            selected={!!draft.accounts?.includes(a.id)}
            onPress={() => update({ accounts: toggle(draft.accounts, a.id) })}
          />
        ))}
      </Group>
      <Group label="Payment method">
        {paymentMethods.map((m) => (
          <Btn
            key={m}
            pill
            title={methodLabels[m]}
            hint={"Payment method: " + methodLabels[m]}
            selected={!!draft.methods?.includes(m)}
            onPress={() => update({ methods: toggle(draft.methods, m) })}
          />
        ))}
      </Group>
      {tags.length > 0 && (
        <Group label="Tags">
          {tags.slice(0, 20).map((tag) => (
            <Btn
              key={tag}
              pill
              title={"#" + tag}
              selected={!!draft.tags?.includes(tag)}
              onPress={() => update({ tags: toggle(draft.tags, tag) })}
            />
          ))}
        </Group>
      )}
      <Group label="Dates">
        <Picker
          compact
          mode="date"
          dateLabel="From date"
          value={draft.from ?? today}
          onChange={(from) => update({ from })}
          pill={{ title: draft.from ? "From " + formatDate(draft.from) : "From any date", selected: !!draft.from }}
        />
        <Picker
          compact
          mode="date"
          dateLabel="Until date"
          value={draft.through ?? today}
          onChange={(through) => update({ through })}
          pill={{ title: draft.through ? "Until " + formatDate(draft.through) : "Until any date", selected: !!draft.through }}
        />
        {(draft.from || draft.through) && (
          <Btn pill title="Any date" icon="close" onPress={() => update({ from: undefined, through: undefined })} />
        )}
      </Group>
      <View style={styles.amounts}>
        <View style={{ flex: 1 }}>
          <SheetField label="Minimum amount" value={min} onChangeText={setMin} keyboardType="decimal-pad" placeholder="Any" />
        </View>
        <View style={{ flex: 1 }}>
          <SheetField label="Maximum amount" value={max} onChangeText={setMax} keyboardType="decimal-pad" placeholder="Any" />
        </View>
      </View>
      <Group label="Sort by">
        {(Object.keys(sortNames) as EntrySort["by"][]).map((by) => (
          <Btn key={by} pill title={sortNames[by]} selected={order.by === by} onPress={() => setOrder({ ...order, by })} />
        ))}
        <Btn
          pill
          icon="sort"
          title={order.dir === "desc" ? (order.by === "date" ? "Newest first" : "High to low") : order.by === "date" ? "Oldest first" : "Low to high"}
          onPress={() => setOrder({ ...order, dir: order.dir === "desc" ? "asc" : "desc" })}
        />
      </Group>
    </ActionSheet>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  amounts: { flexDirection: "row", gap: spacing.sm },
});
