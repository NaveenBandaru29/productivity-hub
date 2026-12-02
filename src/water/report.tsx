import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { formatDate } from "../hub/format-date";
import { Btn, Label, Panel, Row, useColors } from "../hub/ui";
import { localDay } from "../reminders/model";
import { reportDays, volume, type Unit } from "./hydration";

export function WaterReport({
  today,
  days,
  unit,
  monthly = false,
}: {
  today: string;
  days: Map<string, { ml: number }>;
  unit: Unit;
  monthly?: boolean;
}) {
  const c = useColors();
  const [month, setMonth] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const count = monthly && month ? Number(today.slice(-2)) : 7;
  const buckets = reportDays(today, days, count);
  const total = buckets.reduce((sum, item) => sum + item.ml, 0);
  const max = Math.max(1, ...buckets.map((item) => item.ml));
  const ink = c.accent;
  return (
    <Panel title={month && monthly ? "This month" : "Last 7 days"}>
      {monthly && (
        <Row>
          <Btn
            title="Weekly"
            selected={!month}
            onPress={() => setMonth(false)}
          />
          <Btn
            title="Monthly"
            selected={month}
            onPress={() => setMonth(true)}
          />
        </Row>
      )}
      <View style={styles.summary}>
        <View>
          <Label small>Total intake</Label>
          <Text style={[styles.number, { color: c.fg }]}>
            {volume(total, unit)} {unit}
          </Text>
        </View>
        <View>
          <Label small>Days logged</Label>
          <Label bold>
            {buckets.filter((x) => x.ml > 0).length} of {count}
          </Label>
        </View>
      </View>
      {buckets
        .slice(0, month && !expanded ? 7 : count)
        .map(({ day, ml }, i) => (
          <View
            key={day}
            accessible
            accessibilityLabel={
              formatDate(day) + ", " + volume(ml, unit) + " " + unit
            }
            style={styles.day}
          >
            <View style={styles.dateLine}>
              <Text
                style={{
                  color: i === 0 ? ink : c.fg,
                  fontSize: 15,
                  fontWeight: "700",
                }}
              >
                {i === 0
                  ? "Today"
                  : i === 1
                    ? "Yesterday"
                    : localDay(day).toLocaleDateString(undefined, {
                        weekday: "short",
                      })}
              </Text>
              <Label small>{formatDate(day)}</Label>
            </View>
            <View style={styles.valueLine}>
              <View
                style={[
                  styles.track,
                  { backgroundColor: c.wash },
                ]}
              >
                <View
                  style={{
                    width: `${(100 * ml) / max}%`,
                    height: 8,
                    borderRadius: 4,
                    backgroundColor: ink,
                    opacity: i === 0 ? 1 : 0.78,
                  }}
                />
              </View>
              <Text
                style={{
                  color: c.fg,
                  fontWeight: "600",
                  fontVariant: ["tabular-nums"],
                }}
              >
                {volume(ml, unit)} {unit}
              </Text>
            </View>
          </View>
        ))}
      {month && count > 7 && (
        <Btn
          title={expanded ? "Show fewer days" : "Show all " + count + " days"}
          quiet
          onPress={() => setExpanded(!expanded)}
        />
      )}
      {!total && <Label small>Log a drink to start this chart.</Label>}
    </Panel>
  );
}
const styles = StyleSheet.create({
  summary: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    flexWrap: "wrap",
    paddingBottom: 8,
  },
  number: { fontSize: 27, fontWeight: "700", letterSpacing: -1 },
  day: { gap: 5, paddingVertical: 3 },
  dateLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
  },
  valueLine: { flexDirection: "row", alignItems: "center", gap: 12 },
  track: { height: 8, borderRadius: 4, flex: 1, overflow: "hidden" },
});
