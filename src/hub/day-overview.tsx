import { StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { layout, spacing, typography } from "./design";
import { Icon, type IconName } from "./icons";
import { SymbolIcon } from "./symbols";
import { StreakPlant } from "./illustrations";
import { FillBar } from "./progress-ring";
import { Touch } from "./motion";
import { useColors } from "./theme";

export type DayMetric = {
  key: string;
  icon: IconName;
  label: string;
  value: string;
  progress?: number;
  /** Days in a row, drawn as a growing plant. */
  streak?: number;
};

/** The rest of the day at a glance. The day itself stands in the sky above. */
export function DayOverview({ metrics }: { metrics: DayMetric[] }) {
  const c = useColors();
  if (!metrics.length) return null;
  return (
    <View style={[styles.card, { backgroundColor: c.surface }]}>
      {metrics.map((metric, index) => (
        <View
          key={metric.key}
          style={[
            styles.metric,
            index > 0 && styles.next,
            { borderColor: c.divider },
          ]}
        >
          {metric.key === "water" && metric.progress !== undefined ? (
            <Touch
              accessibilityRole="button"
              accessibilityLabel={
                "Water, " +
                metric.value +
                ", " +
                Math.round(metric.progress * 100) +
                "%"
              }
              onPress={() => router.push("/water")}
              style={{ gap: spacing.sm }}
            >
              <View style={styles.row}>
                <View style={[styles.dot, { backgroundColor: c.wash }]}>
                  <SymbolIcon name="water" size={14} color={c.accent} />
                </View>
                <Text
                  style={[typography.label, { color: c.fg, marginEnd: "auto" }]}
                >
                  {metric.label}
                </Text>
                <Text style={[typography.numeric, { color: c.muted }]}>
                  {metric.value}
                </Text>
                <Text style={[typography.label, { color: c.accent }]}>
                  {Math.round(metric.progress * 100)}%
                </Text>
              </View>
              <FillBar value={metric.progress} />
            </Touch>
          ) : (
            <View style={styles.row}>
              {metric.streak ? (
                <StreakPlant days={metric.streak} size={36} />
              ) : (
                <Icon name={metric.icon} size={16} color={c.accent} />
              )}
              <Text
                style={[typography.label, { color: c.fg, marginEnd: "auto" }]}
              >
                {metric.label}
              </Text>
              <Text style={[typography.numeric, { color: c.muted }]}>
                {metric.value}
              </Text>
            </View>
          )}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderCurve: "continuous", borderRadius: layout.radius,
    padding: spacing.lg,
    gap: spacing.md,
  },
  metric: { minHeight: 40, justifyContent: "center" },
  next: { borderTopWidth: 1, paddingTop: spacing.md },
  row: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  dot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
});
