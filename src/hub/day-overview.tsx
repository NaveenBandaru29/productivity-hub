import { StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { layout, spacing, typography } from "./design";
import { Icon, type IconName } from "./icons";
import { SymbolIcon } from "./symbols";
import { ProgressRing } from "./progress-ring";
import { Touch } from "./motion";
import { useColors } from "./theme";

export type DayMetric = {
  key: string;
  icon: IconName;
  label: string;
  value: string;
  progress?: number;
};

export function DayOverview({
  progress,
  headline,
  detail,
  metrics,
}: {
  progress: number | null;
  headline: string;
  detail: string;
  metrics: DayMetric[];
}) {
  const c = useColors();
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: c.surface, borderColor: c.border },
      ]}
    >
      <View style={styles.top}>
        <View style={styles.copy}>
          <Text style={[typography.eyebrow, { color: c.muted }]}>OVERVIEW</Text>
          <View style={styles.headline}>
            <Text style={[typography.metric, { color: c.fg }]}>{headline}</Text>
            <Text style={[typography.caption, { color: c.muted }]}>
              {detail}
            </Text>
          </View>
        </View>
        {progress === null ? (
          <Icon name="calendar" size={28} color={c.accent} />
        ) : (
          <ProgressRing
            value={progress}
            size={56}
            stroke={5}
            label={Math.round(progress * 100) + "%"}
            accessibilityLabel={headline + ". " + detail}
          />
        )}
      </View>
      {metrics.map((metric) => (
        <View
          key={metric.key}
          style={[styles.metric, { borderColor: c.divider }]}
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
              <View style={[styles.bar, { backgroundColor: c.wash }]}>
                <View
                  style={[
                    styles.bar,
                    {
                      width: `${Math.min(100, metric.progress * 100)}%`,
                      backgroundColor: c.accent,
                    },
                  ]}
                />
              </View>
            </Touch>
          ) : (
            <View style={styles.row}>
              <Icon name={metric.icon} size={16} color={c.accent} />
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
    borderWidth: 1,
    borderRadius: layout.radius,
    padding: spacing.lg,
    gap: spacing.md,
  },
  top: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  copy: { flex: 1, gap: spacing.xs },
  headline: {
    flexDirection: "column",
    alignItems: "baseline",
    flexWrap: "wrap",
    columnGap: spacing.sm,
  },
  metric: { borderTopWidth: 1, paddingTop: spacing.md },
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
  bar: { height: 6, borderRadius: 3 },
});
