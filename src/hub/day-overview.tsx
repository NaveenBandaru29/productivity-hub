import React from "react";
import { StyleSheet, Text, View, useWindowDimensions } from "react-native";
import Svg, {
  Defs,
  LinearGradient,
  Rect,
  Stop,
} from "react-native-svg";
import { layout, spacing, typography } from "./design";
import { Icon, type IconName } from "./icons";
import { ProgressRing } from "./progress-ring";
import { veil } from "./accent";
import { useColors } from "./theme";

export type DayMetric = {
  key: string;
  icon: IconName;
  label: string;
  value: string;
};

/**
 * The day at a glance. One large ring for overall progress, a plain headline,
 * then only the numbers that have something to say today. The soft accent veil
 * behind the top half is the one gradient in the product: it marks the day's
 * centre of gravity and leaves every other surface calm.
 */
export function DayOverview({
  progress,
  headline,
  detail,
  metrics,
}: {
  /** null when there is nothing to measure yet */
  progress: number | null;
  headline: string;
  detail: string;
  metrics: DayMetric[];
}) {
  const c = useColors();
  const paint = veil(c.accentFill, c.dark);
  const { width } = useWindowDimensions();
  const wide = width >= 700;
  return (
    <View
      style={[
        styles.root,
        wide && { padding: spacing.xl },
        { backgroundColor: c.surface, borderColor: c.border },
      ]}
    >
      <Svg
        aria-hidden
        pointerEvents="none"
        style={StyleSheet.absoluteFill}
        width="100%"
        height="100%"
      >
        <Defs>
          <LinearGradient id="dayVeil" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={paint.near} />
            <Stop offset="0.62" stopColor={paint.far} />
            <Stop offset="1" stopColor={paint.edge} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#dayVeil)" />
      </Svg>
      <View style={[styles.top, wide && styles.topWide]}>
        <View style={styles.copy}>
          <Text style={[typography.eyebrow, styles.kicker, { color: c.muted }]}>
            Overview
          </Text>
          <Text
            style={[
              styles.headline,
              wide && styles.headlineWide,
              { color: c.fg },
            ]}
          >
            {headline}
          </Text>
          <Text style={[typography.caption, { color: c.muted }]}>{detail}</Text>
        </View>
        {progress === null ? (
          <View
            style={[
              styles.empty,
              wide && styles.emptyWide,
              { backgroundColor: c.wash },
            ]}
          >
            <Icon
              name="calendar"
              size={wide ? 34 : 28}
              color={c.accent}
            />
          </View>
        ) : (
          <ProgressRing
            value={progress}
            size={wide ? 116 : 96}
            stroke={wide ? 5 : 4}
            label={Math.round(progress * 100) + "%"}
            accessibilityLabel={headline + ". " + detail}
          />
        )}
      </View>
      {metrics.length > 0 && (
        <View style={[styles.metrics, { borderTopColor: c.border }]}>
          {metrics.map((metric) => (
            <View key={metric.key} style={styles.metric}>
              <View style={styles.metricLabel}>
                <Icon name={metric.icon} size={14} color={c.accent} />
                <Text
                  numberOfLines={1}
                  style={[typography.caption, { color: c.muted }]}
                >
                  {metric.label}
                </Text>
              </View>
              <Text style={[typography.numeric, { color: c.fg }]}>
                {metric.value}
              </Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    borderRadius: layout.radius,
    borderWidth: StyleSheet.hairlineWidth,
    padding: layout.cardPadding,
    gap: spacing.lg,
    overflow: "hidden",
  },
  top: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.lg + 2,
    paddingVertical: spacing.sm,
  },
  topWide: { paddingVertical: spacing.md },
  empty: {
    width: 96,
    height: 96,
    borderRadius: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyWide: { width: 116, height: 116, borderRadius: 58 },
  copy: { flex: 1, minWidth: 0, gap: 2 },
  kicker: { textTransform: "uppercase", marginBottom: 2 },
  headline: {
    ...typography.metric,
    fontSize: 30,
    lineHeight: 34,
    letterSpacing: -1.1,
  },
  headlineWide: {
    fontSize: 40,
    lineHeight: 44,
    letterSpacing: -1.6,
  },
  metrics: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: spacing.md,
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: spacing.xl,
    rowGap: spacing.sm,
  },
  metric: {
    flexGrow: 1,
    flexBasis: 150,
    minWidth: 0,
    minHeight: 24,
    justifyContent: "center",
    gap: 1,
  },
  metricLabel: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
});
