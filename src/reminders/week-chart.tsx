import React, { useEffect } from "react";
import { spacing, typography } from "../hub/design";
import { formatDate } from "../hub/format-date";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
} from "react-native-reanimated";
import { IconTile, Label, Panel, useColors } from "../hub/ui";
import { useQuietMotion } from "../hub/motion";
import { localDay } from "./model";
function Bar({ fraction, color, plotHeight }: {
  fraction: number;
  color: string;
  plotHeight: number;
}) {
  const quiet = useQuietMotion(),
    value = useSharedValue(quiet ? fraction : 0);
  useEffect(() => {
    value.value = quiet ? fraction : withTiming(fraction, { duration: 280 });
  }, [fraction, quiet, value]);
  const style = useAnimatedStyle(() => ({
    height: value.value * plotHeight,
  }));
  return (
    <Animated.View
      style={[
        styles.fill,
        { backgroundColor: color },
        style,
      ]}
    />
  );
}
export function WeekChart({
  days,
  total,
}: {
  days: { date: string; count: number }[];
  total: number;
}) {
  const c = useColors(),
    max = Math.max(1, ...days.map((d) => d.count)),
    sum = days.reduce((n, d) => n + d.count, 0);
  const plotHeight = sum ? 80 : 44;

  return (
    <Panel>
      <View style={styles.heading}>
        <IconTile icon="calendar" size={40} />
        <Text accessibilityRole="header" style={[styles.title, { color: c.fg }]}>
          Reminder completions
        </Text>
      </View>
      <View style={styles.summary}>
        <Text style={[styles.total, { color: c.fg }]}>{sum}</Text>
        <Label small>in the last 7 days</Label>
      </View>
      <View style={styles.chart}>
        {days.map(({ date, count }) => {
          const day = localDay(date);
          return (
            <View
              accessible
              accessibilityLabel={`${formatDate(date)}, ${count} completed`}
              key={date}
              style={styles.column}
            >
              <Text style={[styles.tick, { color: c.fg }]} maxFontSizeMultiplier={1.5}>
                {count}
              </Text>
              <View style={[styles.track, { height: plotHeight, backgroundColor: c.bg }]}>
                {count > 0 && <Bar fraction={count / max} color={c.accent} plotHeight={plotHeight} />}
              </View>
              <Text style={[styles.tick, { color: c.muted }]} maxFontSizeMultiplier={1.5}>
                {day.toLocaleDateString(undefined, { weekday: "narrow" })}
              </Text>
              <Text style={[styles.tick, { color: c.muted }]} maxFontSizeMultiplier={1.5}>
                {day.getDate()}
              </Text>
            </View>
          );
        })}
      </View>
      <View style={[styles.footer, { borderColor: c.border }]}>
        <Label small>{total} completed overall</Label>
      </View>
    </Panel>
  );
}

const styles = StyleSheet.create({
  heading: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  title: { ...typography.section, flex: 1 },
  summary: { flexDirection: "row", alignItems: "baseline", flexWrap: "wrap", columnGap: spacing.sm },
  total: { ...typography.display, fontVariant: ["tabular-nums"] },
  chart: { flexDirection: "row", gap: spacing.xs },
  column: { flex: 1, minWidth: 0, alignItems: "center", gap: spacing.xs },
  tick: { ...typography.caption, fontVariant: ["tabular-nums"], textAlign: "center" },
  track: { width: "68%", maxWidth: 36, borderRadius: 6, overflow: "hidden" },
  fill: { position: "absolute", bottom: 0, width: "100%", borderRadius: 6 },
  footer: { borderTopWidth: 1, paddingTop: spacing.md },
});
