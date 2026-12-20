import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { mixColor } from "../hub/accent";
import { fonts, layout, spacing, typography } from "../hub/design";
import { formatDate } from "../hub/format-date";
import { Touch } from "../hub/motion";
import type { HubModule } from "../hub/registry";
import { SymbolIcon } from "../hub/symbols";
import { useColors } from "../hub/theme";
import { localDay } from "../reminders/model";
import type { MetricSummary, WeeklyInput, WeeklyMetric } from "./metrics";

export interface MetricView {
  module: HubModule;
  metric: WeeklyMetric;
  summary: MetricSummary;
}

const weekday = (date: string, style: "short" | "narrow" | "long") =>
  localDay(date).toLocaleDateString(undefined, { weekday: style });

export function describeValue(
  { metric, summary }: MetricView,
  input: WeeklyInput,
) {
  return summary.current === null
    ? (metric.unmeasured ?? "Not measured")
    : metric.format(summary.current, input);
}

/** "+3 vs last week", in the metric's own unit. */
export function describeChange({ metric, summary }: MetricView, input: WeeklyInput) {
  if (summary.change === null) return null;
  if (summary.current === 0 && summary.previous === 0) return "Nothing logged yet";
  const rounded =
    Math.abs(summary.change) < 0.5 ? 0 : Math.round(summary.change);
  if (rounded === 0) return "Same as last week";
  return (
    (rounded > 0 ? "+" : "−") +
    metric.format(Math.abs(rounded), input) +
    " vs last week"
  );
}

/** Seven thin bars. Today is the solid one; unmeasured days are a dot. */
function Spark({ summary }: { summary: MetricSummary }) {
  const c = useColors();
  const max = Math.max(1, ...summary.week.map((d) => d.value ?? 0));
  return (
    <View aria-hidden style={styles.spark}>
      {summary.week.map((d, i) => {
        const last = i === summary.week.length - 1;
        const height =
          d.value === null ? 3 : Math.max(3, Math.round((d.value / max) * 24));
        return (
          <View
            key={d.date}
            style={[
              styles.sparkBar,
              {
                height,
                backgroundColor:
                  d.value === null || d.value === 0
                    ? c.divider
                    : last
                      ? c.accent
                      : mixColor(c.surface, c.accent, 0.45),
              },
            ]}
          />
        );
      })}
    </View>
  );
}

export function MetricTile({
  view,
  input,
  selected,
  onPress,
  width,
}: {
  view: MetricView;
  input: WeeklyInput;
  selected: boolean;
  onPress: () => void;
  width: `${number}%`;
}) {
  const c = useColors();
  const { module, metric, summary } = view;
  const value = describeValue(view, input);
  const change = describeChange(view, input);
  const goalLine =
    summary.goalDays !== null && summary.current !== null
      ? "Goal met " + summary.goalDays + " of 7 days"
      : null;
  const detail = goalLine ?? change;
  return (
    <Touch
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={[metric.label, value, detail].filter(Boolean).join(", ")}
      accessibilityHint={"Shows the " + (module.shortName ?? module.name) + " report"}
      onPress={onPress}
      style={[
        styles.tile,
        {
          width,
          backgroundColor: selected ? c.wash : c.surface,
          borderColor: selected ? c.accent : c.border,
        },
      ]}
    >
      <View style={styles.tileHead}>
        <SymbolIcon
          name={module.icon}
          size={18}
          color={c[module.iconTone ?? "accent"]}
        />
        <Text
          numberOfLines={2}
          style={[typography.label, { color: c.muted, flex: 1 }]}
        >
          {metric.label}
        </Text>
      </View>
      <Text
        style={[
          summary.current === null ? typography.bodyStrong : typography.metric,
          { color: summary.current === null ? c.muted : c.fg },
        ]}
      >
        {value}
      </Text>
      <View style={styles.tileFoot}>
        <Spark summary={summary} />
        {detail ? (
          <View style={styles.change}>
            <Text style={[typography.caption, { color: c.muted, flexShrink: 1 }]}>
              {detail}
            </Text>
          </View>
        ) : (
          <Text style={[typography.caption, { color: c.muted }]}>
            {summary.current === null ? "No readings this week" : "New this week"}
          </Text>
        )}
      </View>
    </Touch>
  );
}

/**
 * One row a module, one column a day. Shade deepens with that module's own
 * busiest day, so rows with different units still compare at a glance.
 */
export function WeekRhythm({
  views,
  input,
  busiest,
  onSelect,
}: {
  views: MetricView[];
  input: WeeklyInput;
  busiest: string | null;
  onSelect: (id: string) => void;
}) {
  const c = useColors();
  const dates = views[0]?.summary.week.map((d) => d.date) ?? [];
  return (
    <View
      style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}
    >
      <View style={{ gap: spacing.xs }}>
        <Text accessibilityRole="header" style={[typography.subheading, { color: c.fg }]}>
          Daily rhythm
        </Text>
        <Text style={[typography.caption, { color: c.muted }]}>
          {busiest
            ? "Your most active day was " +
              weekday(busiest, "long") +
              ", " +
              formatDate(busiest) +
              "."
            : "Compare your activity across the last seven days."}
        </Text>
      </View>
      <View style={styles.grid}>
        <View style={styles.gridRow}>
          <View style={styles.rowLabel} />
          {dates.map((date) => (
            <View key={date} style={styles.cell} aria-hidden>
              <Text
                maxFontSizeMultiplier={1.3}
                style={[
                  typography.eyebrow,
                  {
                    color: date === input.today ? c.accent : c.muted,
                    textAlign: "center",
                  },
                ]}
              >
                {weekday(date, "narrow")}
              </Text>
              <Text
                maxFontSizeMultiplier={1.3}
                style={[
                  typography.numeric,
                  {
                    color: date === input.today ? c.accent : c.muted,
                    textAlign: "center",
                  },
                ]}
              >
                {localDay(date).getDate()}
              </Text>
            </View>
          ))}
        </View>
        {views.map((view) => {
          const { module, metric, summary } = view;
          const max = Math.max(0, ...summary.week.map((d) => d.value ?? 0));
          return (
            <View key={module.id} style={styles.gridRow}>
              <Text
                numberOfLines={1}
                maxFontSizeMultiplier={1.3}
                style={[typography.label, styles.rowLabel, { color: c.fg }]}
              >
                {metric.short}
              </Text>
              {summary.week.map((d) => {
                const fraction = d.value && max ? d.value / max : 0;
                const label =
                  formatDate(d.date) +
                  ", " +
                  (d.value === null
                    ? "not measured"
                    : metric.format(d.value, input) + " " + metric.noun);
                return (
                  <Touch
                    key={d.date}
                    accessibilityRole="button"
                    accessibilityLabel={label}
                    tooltip
                    onPress={() => onSelect(module.id)}
                    style={styles.cell}
                  >
                    <View
                      style={[
                        styles.swatch,
                        d.value === null
                          ? { borderWidth: 1, borderStyle: "dashed", borderColor: c.border }
                          : {
                              backgroundColor:
                                fraction > 0
                                  ? mixColor(c.surface, c.accent, 0.2 + fraction * 0.8)
                                  : c.track,
                            },
                      ]}
                    />
                  </Touch>
                );
              })}
            </View>
          );
        })}
      </View>
      <View style={styles.legend} aria-hidden>
        <Text style={[typography.caption, { color: c.muted }]}>Less</Text>
        {[0, 0.35, 0.65, 1].map((f) => (
          <View
            key={f}
            style={[
              styles.legendSwatch,
              {
                backgroundColor:
                  f === 0 ? c.track : mixColor(c.surface, c.accent, 0.2 + f * 0.8),
              },
            ]}
          />
        ))}
        <Text style={[typography.caption, { color: c.muted }]}>More</Text>
        <View style={[styles.legendSwatch, styles.legendGap, { borderWidth: 1, borderStyle: "dashed", borderColor: c.border }]} />
        <Text style={[typography.caption, { color: c.muted }]}>Not measured</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    borderWidth: 1,
    borderRadius: layout.radius,
    padding: spacing.lg,
    gap: spacing.sm,
    minHeight: 148,
    flexGrow: 1,
  },
  tileHead: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  tileFoot: { gap: spacing.sm, marginTop: "auto" },
  change: { flexDirection: "row", alignItems: "center", gap: 2 },
  spark: { flexDirection: "row", alignItems: "flex-end", gap: 3, height: 24 },
  sparkBar: { width: 6, borderRadius: 2 },
  card: {
    borderWidth: 1,
    borderRadius: layout.radius,
    padding: spacing.lg,
    gap: spacing.md,
  },
  grid: { gap: 6 },
  gridRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  rowLabel: { width: 76, fontFamily: fonts.medium },
  cell: { flex: 1, minWidth: 0, alignItems: "stretch", gap: 2 },
  swatch: { height: 28, borderRadius: 6 },
  legend: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: spacing.xs,
    paddingTop: spacing.xs,
  },
  legendSwatch: { width: 14, height: 14, borderRadius: 4 },
  legendGap: { marginStart: spacing.md },
});
