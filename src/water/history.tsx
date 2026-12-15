import { StyleSheet, Text, View } from "react-native";
import { typography } from "../hub/design";
import { formatDate } from "../hub/format-date";
import { formatTime } from "../hub/format-time";
import { Reveal, StateIcon, Touch } from "../hub/motion";
import { usePopup } from "../hub/popup";
import { useTimeFormat } from "../hub/storage";
import { SymbolIcon } from "../hub/symbols";
import { Btn, Label, useColors } from "../hub/ui";
import { removeWaterRecord } from "./actions";
import type { Drink, Unit, hydrationHistory } from "./hydration";
import { volume } from "./hydration";
import { WaterCard } from "./water-ui";
export function Timeline({ drinks, unit }: { drinks: Drink[]; unit: Unit }) {
  const c = useColors();
  const format = useTimeFormat();
  const { confirm } = usePopup();
  if (!drinks.length)
    return <Label small>Your first drink today will appear here.</Label>;
  return (
    <View>
      {drinks.map(({ id, value }, i) => {
        const time = formatTime(value.time, format);
        return (
          <View
            key={id}
            style={[
              styles.entry,
              {
                borderTopColor: c.divider,
                borderTopWidth: i ? StyleSheet.hairlineWidth : 0,
              },
            ]}
          >
            <View style={[styles.marker, { backgroundColor: c.wash }]}>
              <SymbolIcon name="water" size={16} color={c.accent} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[typography.numeric, { color: c.fg }]}>
                {volume(value.ml, unit)} {unit}
              </Text>
              <Label small>{time}</Label>
            </View>
            <Btn
              title={
                "Remove " + volume(value.ml, unit) + " " + unit + " at " + time
              }
              icon="delete"
              iconOnly
              quiet
              onPress={() =>
                void confirm({
                  tone: "danger",
                  icon: "delete",
                  title: "Remove this drink?",
                  description:
                    "This will update the total for " +
                    formatDate(value.day) +
                    " and your hydration reports.",
                  details: [
                    {
                      label: "Amount",
                      value: volume(value.ml, unit) + " " + unit,
                    },
                    { label: "Time", value: time },
                  ],
                  confirmLabel: "Remove drink",
                  cancelLabel: "Keep drink",
                  onConfirm: () => removeWaterRecord("water.drink", id),
                })
              }
            />
          </View>
        );
      })}
    </View>
  );
}

export function DrinkHistory({
  history: { dates, days },
  unit,
  today,
  expanded,
  setExpanded,
  limit,
  setLimit,
}: {
  expanded: string | null;
  setExpanded: (date: string | null) => void;
  limit: number;
  setLimit: (count: number) => void;
  history: ReturnType<typeof hydrationHistory>;
  unit: Unit;
  today: string;
}) {
  const c = useColors();
  return (
    <WaterCard title="Drink history">
      {!dates.length && (
        <Label small>
          Log your first drink to see your daily history here.
        </Label>
      )}
      {dates.slice(0, limit).map((day) => {
        const record = days.get(day)!;
        return (
          <View key={day}>
            <Touch
              accessibilityRole="button"
              accessibilityState={{ expanded: expanded === day }}
              accessibilityLabel={
                formatDate(day) + ", " + volume(record.ml, unit) + " " + unit
              }
              feedback
              onPress={() => setExpanded(expanded === day ? null : day)}
              style={[styles.historyRow, { borderBottomColor: c.divider }]}
            >
              <View
                style={[
                  styles.rowIcon,
                  { backgroundColor: expanded === day ? c.tint : c.wash },
                ]}
              >
                <SymbolIcon name="calendar" color={c.accent} size={18} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[typography.subheading, { color: c.fg }]}>
                  {day === today ? "Today" : formatDate(day)}
                </Text>
                <Label small>
                  {record.drinks.length}{" "}
                  {record.drinks.length === 1 ? "drink" : "drinks"}
                </Label>
              </View>
              <Text
                style={[typography.numeric, { color: c.fg, flexShrink: 1 }]}
              >
                {volume(record.ml, unit)} {unit}
              </Text>
              <StateIcon active={expanded === day} rotate>
                <SymbolIcon name="down" size={16} color={c.muted} />
              </StateIcon>
            </Touch>
            {expanded === day && (
              <Reveal>
                <Timeline drinks={record.drinks} unit={unit} />
              </Reveal>
            )}
          </View>
        );
      })}
      {dates.length > limit && (
        <Btn
          title="Show earlier days"
          quiet
          onPress={() => setLimit(limit + 14)}
        />
      )}
    </WaterCard>
  );
}
const styles = StyleSheet.create({
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },

  entry: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 10,
    paddingVertical: 9,
  },
  marker: {
    height: 34,
    width: 34,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  historyRow: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: 9,
  },
});
