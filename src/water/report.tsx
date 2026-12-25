import { router } from "expo-router";
import { InsightCard, ReportLink } from "../hub/insight-card";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { CountText } from "../hub/count-text";
import { formatDate } from "../hub/format-date";
import { WaterCard, WaterSelector } from "./water-ui";
import { fonts, typography } from "../hub/design";
import { Btn, Label, useColors } from "../hub/ui";
import { localDay } from "../reminders/model";
import { countingVolume, reportDays, volume, type Unit } from "./hydration";

export function WaterReport({
  today,
  days,
  unit,
  goal,
  monthly = false,
  insight = false,
}: {
  today: string;
  days: Map<string, { ml: number }>;
  unit: Unit;
  goal?: number | null;
  monthly?: boolean;
  insight?: boolean;
}) {
  const c = useColors();
  const [month, setMonth] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const count = monthly && month ? Number(today.slice(-2)) : 7;
  const buckets = reportDays(today, days, count);
  const total = buckets.reduce((sum, item) => sum + item.ml, 0);
  // Keep the scale comparable to the goal without clipping above-goal days.
  const max = Math.max(goal ?? 1, ...buckets.map((item) => item.ml));
  const ink = c.accent;
  const Container = insight ? InsightCard : WaterCard;
  const period = monthly ? (
    <WaterSelector
      variant="period"
      label="Reporting period"
      options={[
        { value: "week", label: "Weekly" },
        { value: "month", label: "Monthly" },
      ]}
      value={month ? "month" : "week"}
      onChange={(v) => setMonth(v === "month")}
    />
  ) : undefined;
  return (
    <Container
      action={period}
      title={month && monthly ? "This month" : "Last 7 days"}
    >
      {insight && (
        <ReportLink
          icon="water"
          title="Weekly hydration"
          label="Open water tracker"
          onPress={() => router.push("/water")}
        />
      )}
      <View
        style={[
          styles.summary,
          !insight && { borderBottomWidth: 1, borderBottomColor: c.border },
        ]}
      >
        <View style={{ flexShrink: 1 }}>
          <Label small>Total intake</Label>
          <CountText
            value={total}
            format={countingVolume(total, unit)}
            unit={unit}
            style={[styles.number, { color: c.fg }]}
          />
        </View>
        <View style={{ alignItems: "flex-end" }}>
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
              <Text style={[typography.caption, { color: c.fg }]}>
                {i === 0
                  ? "Today"
                  : i === 1
                    ? "Yesterday"
                    : localDay(day).toLocaleDateString(undefined, {
                        weekday: "short",
                      })}{" "}
                {formatDate(day)}
              </Text>
              <Text
                style={[
                  typography.numeric,
                  { color: c.fg, fontFamily: fonts.semibold },
                ]}
              >
                {volume(ml, unit)} {unit}
              </Text>
            </View>
            <View style={[styles.track, { backgroundColor: c.wash }]}>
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
    </Container>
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
  number: typography.metric,
  day: { gap: 4 },
  dateLine: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    flexWrap: "wrap",
  },
  track: { height: 8, borderRadius: 4, overflow: "hidden" },
});
