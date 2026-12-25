import { router } from "expo-router";
import { InsightCard, ReportIcon } from "../hub/insight-card";
import React, { useEffect } from "react";
import { CountText } from "../hub/count-text";
import { spacing, typography } from "../hub/design";
import { formatDate } from "../hub/format-date";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
} from "react-native-reanimated";
import { Label, useColors } from "../hub/ui";
import { fill, Touch, useQuietMotion } from "../hub/motion";
import { withNoun } from "../insights/metrics";
import { localDay } from "./model";
function Bar({ fraction }: { fraction: number }) {
  const c = useColors();
  const quiet = useQuietMotion();
  const value = useSharedValue(quiet ? fraction : 0);
  useEffect(() => {
    value.set(quiet ? fraction : withSpring(fraction, fill));
  }, [fraction, quiet, value]);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: 56 - Math.max(4, value.get() * 56) }],
  }));
  return (
    <View style={[styles.track, { backgroundColor: c.wash }]}>
      {fraction > 0 ? (
        <View style={{ height: 56, overflow: "hidden", borderRadius: 8 }}>
          <Animated.View
            style={[
              styles.fill,
              { backgroundColor: c.accent, height: 56 },
              style,
            ]}
          />
        </View>
      ) : (
        <View
          style={[styles.fill, { backgroundColor: c.divider, height: 4 }]}
        />
      )}
    </View>
  );
}
export function WeekChart({
  days,
  total,
  title = "Reminder completions",
  noun = "completed",
  open = { label: "Open Reminders", href: "/reminders" },
  overall = "completed overall",
}: {
  days: { date: string; count: number }[];
  total: number;
  title?: string;
  /** Follows each day's count in its accessibility label. */
  noun?: string;
  open?: { label: string; href: "/reminders" | "/todo" | "/pomodoro" | "/calendar" };
  /** Follows the overall total in the footer. */
  overall?: string;
}) {
  const c = useColors(),
    max = Math.max(1, ...days.map((d) => d.count)),
    sum = days.reduce((n, d) => n + d.count, 0);
  return (
    <InsightCard>
      <View style={styles.heading}>
        <View style={{ flex: 1, gap: spacing.xs }}>
          <Text
            accessibilityRole="header"
            style={[typography.subheading, { color: c.fg }]}
          >
            {title}
          </Text>
          <View style={styles.summary}>
            <CountText value={sum} style={[typography.metric, { color: c.fg }]} />
            <Label small>in the last 7 days</Label>
          </View>
        </View>
        <ReportIcon name="bars" color={c.accent} />
      </View>
      <View style={styles.chart}>
        {days.map(({ date, count }, index) => {
          const day = localDay(date);
          const color = index === days.length - 1 ? c.accent : c.muted;
          return (
            <View
              key={date}
              accessible
              accessibilityLabel={
                formatDate(date) + ", " + withNoun(String(count), noun)
              }
              style={styles.column}
            >
              <Text
                style={[typography.numeric, { color }]}
                maxFontSizeMultiplier={1.5}
              >
                {count}
              </Text>
              <Bar fraction={count / max} />
              <Text
                style={[typography.eyebrow, { color }]}
                maxFontSizeMultiplier={1.5}
              >
                {day.toLocaleDateString(undefined, { weekday: "narrow" })}
              </Text>
              <Text
                style={[typography.numeric, { color }]}
                maxFontSizeMultiplier={1.5}
              >
                {day.getDate()}
              </Text>
            </View>
          );
        })}
      </View>
      <View style={[styles.footer, { borderColor: c.divider }]}>
        <Label small>{total + " " + overall}</Label>
        <Touch
          accessibilityRole="button"
          accessibilityLabel={open.label}
          hitSlop={{ top: 12, bottom: 14, left: 6, right: 8 }}
          onPress={() => router.push(open.href)}
        >
          <Text style={[typography.label, { color: c.accent }]}>
            {open.label}
          </Text>
        </Touch>
      </View>
    </InsightCard>
  );
}
const styles = StyleSheet.create({
  heading: { flexDirection: "row", gap: spacing.md },
  summary: {
    flexDirection: "row",
    alignItems: "baseline",
    flexWrap: "wrap",
    columnGap: spacing.sm,
  },
  chart: {
    flexDirection: "row",
    paddingTop: spacing.sm,
    gap: spacing.sm,
    alignItems: "flex-end",
  },
  column: { flex: 1, minWidth: 0, alignItems: "center", gap: 6 },
  track: {
    height: 80,
    width: 20,
    padding: 4,
    borderRadius: 10,
    justifyContent: "flex-end",
  },
  fill: { width: "100%", borderRadius: 8, minHeight: 4 },
  footer: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
  },
});
