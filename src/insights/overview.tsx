import React, { type ComponentRef, type Ref } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { mixColor } from "../hub/accent";
import { fonts, hueColor, layout, spacing, typography } from "../hub/design";
import { formatDate } from "../hub/format-date";
import { Touch } from "../hub/motion";
import type { HubModule } from "../hub/registry";
import { HueTile, useColors } from "../hub/ui";
import { localDay } from "../reminders/model";
import { withNoun, type MetricSummary, type WeeklyInput, type WeeklyMetric } from "./metrics";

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

/** Seven bars across the row. Today is the solid one; unmeasured days are a dot. */
function Spark({ view }: { view: MetricView }) {
  const c = useColors();
  const { summary } = view;
  const color = hueColor(view.module.hue, c.dark);
  const max = Math.max(1, ...summary.week.map((d) => d.value ?? 0));
  return (
    <View aria-hidden style={styles.spark}>
      {summary.week.map((d, i) => (
        <View
          key={d.date}
          style={[
            styles.sparkBar,
            {
              height: d.value === null ? 3 : Math.max(3, Math.round((d.value / max) * 26)),
              backgroundColor: !d.value
                ? c.divider
                : i === summary.week.length - 1
                  ? color
                  : mixColor(c.surface, color, 0.42),
            },
          ]}
        />
      ))}
    </View>
  );
}

function tileDetail(view: MetricView, input: WeeklyInput) {
  const { summary } = view;
  const goalLine =
    summary.goalDays !== null && summary.current !== null
      ? "Goal met " + summary.goalDays + " of 7 days"
      : null;
  return goalLine ?? describeChange(view, input);
}

export function tileLabel(view: MetricView, input: WeeklyInput) {
  return [view.metric.label, describeValue(view, input), tileDetail(view, input)]
    .filter(Boolean)
    .join(", ");
}

export type TileHandle = ComponentRef<typeof Pressable>;

/**
 * A tool's week as one line of the ledger. The expanded popup draws this same
 * body at the top, so the line it grew from stays recognisable.
 */
export function MetricRow({
  view,
  input,
  expanded,
  hidden = false,
  onPress,
  ref,
  frame,
}: {
  view: MetricView;
  input: WeeklyInput;
  /** The popup is showing this row's report. */
  expanded: boolean;
  /** The popup covers this row, so the row itself steps aside. */
  hidden?: boolean;
  onPress: () => void;
  ref?: Ref<TileHandle>;
  /** The row's resting place, which the press feedback never shrinks. */
  frame?: Ref<ComponentRef<typeof View>>;
}) {
  const { module } = view;
  return (
    // The wrapper hides the row while the popup stands in for it: the press
    // feedback animates the pressable's own opacity, which would win.
    <View ref={frame} collapsable={false} style={{ opacity: hidden ? 0 : 1 }}>
      <Touch
        ref={ref}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={tileLabel(view, input)}
        accessibilityHint={"Opens the " + (module.shortName ?? module.name) + " report"}
        onPress={onPress}
        style={styles.row}
      >
        <TileBody view={view} input={input} />
      </Touch>
    </View>
  );
}

export function TileBody({
  view,
  input,
}: {
  view: MetricView;
  input: WeeklyInput;
}) {
  const c = useColors();
  const { module, metric, summary } = view;
  const none = summary.current === null;
  return (
    <>
      <View style={styles.rowHead}>
        <HueTile icon={module.icon} hue={module.hue} size={28} />
        <Text style={[typography.label, { color: c.fg, flex: 1 }]}>{metric.label}</Text>
        <Text
          numberOfLines={1}
          maxFontSizeMultiplier={1.5}
          style={[none ? typography.label : styles.value, { color: none ? c.muted : c.fg }]}
        >
          {describeValue(view, input)}
        </Text>
      </View>
      <View style={styles.rowFoot}>
        <Spark view={view} />
        <Text style={[typography.caption, styles.detail, { color: c.muted }]}>
          {tileDetail(view, input) ?? (none ? "No readings this week" : "New this week")}
        </Text>
      </View>
    </>
  );
}

/** The one number that moved most, day against the same day a week before. */
export function ShiftCard({
  view,
  input,
  onPress,
}: {
  view: MetricView;
  input: WeeklyInput;
  onPress: (target: unknown) => void;
}) {
  const c = useColors();
  const { metric, module, summary } = view;
  const color = hueColor(module.hue, c.dark);
  const last = mixColor(c.surface, c.fg, c.dark ? 0.34 : 0.24);
  const max = Math.max(1, ...summary.week.map((d) => d.value ?? 0), ...summary.before.map((d) => d.value ?? 0));
  const change = describeChange(view, input);
  const up = (summary.change ?? 0) > 0;
  const percent = Math.round((Math.abs(summary.change ?? 0) / (summary.previous || 1)) * 100);
  const bar = (value: number | null) => Math.max(2, ((value ?? 0) / max) * 104);
  return (
    <Touch
      accessibilityRole="button"
      accessibilityLabel={"Biggest change: " + metric.label + ", " + change}
      accessibilityHint={"Opens the " + (module.shortName ?? module.name) + " report"}
      onPress={(e) => onPress(e.currentTarget)}
      style={[styles.card, { backgroundColor: c.surface }]}
    >
      <View style={styles.shiftHead}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[typography.section, { color: c.fg }]}>
            {metric.label + (up ? " went up " : " went down ") + percent + "%"}
          </Text>
          <Text style={[typography.caption, { color: c.muted }]}>{change}</Text>
        </View>
        <HueTile icon={module.icon} hue={module.hue} size={40} />
      </View>
      <View aria-hidden style={styles.pairs}>
        {summary.week.map((d, i) => (
          <View key={d.date} style={styles.pair}>
            <View style={styles.pairBars}>
              <View style={[styles.pairBar, { height: bar(summary.before[i]?.value ?? null), backgroundColor: last }]} />
              <View style={[styles.pairBar, { height: bar(d.value), backgroundColor: color }]} />
            </View>
            <Text maxFontSizeMultiplier={1.3} style={[typography.caption, { color: c.muted }]}>
              {weekday(d.date, "narrow")}
            </Text>
          </View>
        ))}
      </View>
      <View aria-hidden style={styles.legend}>
        <View style={[styles.legendSwatch, { backgroundColor: color }]} />
        <Text style={[typography.caption, { color: c.muted }]}>This week</Text>
        <View style={[styles.legendSwatch, styles.legendGap, { backgroundColor: last }]} />
        <Text style={[typography.caption, { color: c.muted }]}>Week before</Text>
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
  onSelect,
}: {
  views: MetricView[];
  input: WeeklyInput;
  onSelect: (id: string, target: unknown) => void;
}) {
  const c = useColors();
  const dates = views[0]?.summary.week.map((d) => d.date) ?? [];
  return (
    <View
      style={[styles.card, { backgroundColor: c.surface }]}
    >
      <View style={{ gap: spacing.xs }}>
        <Text accessibilityRole="header" style={[typography.subheading, { color: c.fg }]}>
          Daily rhythm
        </Text>
        <Text style={[typography.caption, { color: c.muted }]}>
          Each tool against its own busiest day of the last seven.
        </Text>
      </View>
      <View style={styles.grid}>
        <View style={styles.gridRow}>
          <View style={styles.rowLabel} />
          {dates.map((date) => (
            <View key={date} style={styles.cell} aria-hidden>
              <Text
                maxFontSizeMultiplier={1.15}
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
                maxFontSizeMultiplier={1.15}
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
                maxFontSizeMultiplier={1.15}
                adjustsFontSizeToFit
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
                    : withNoun(metric.format(d.value, input), metric.noun));
                return (
                  <Touch
                    key={d.date}
                    accessibilityRole="button"
                    accessibilityLabel={label}
                    tooltip
                    onPress={(e) => onSelect(module.id, e.currentTarget)}
                    style={[styles.cell, styles.dayTarget]}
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
  row: { paddingHorizontal: spacing.lg, paddingVertical: 14, gap: spacing.sm },
  rowHead: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  rowFoot: { flexDirection: "row", alignItems: "flex-end", gap: spacing.lg, paddingStart: 40 },
  detail: { flex: 1.3, textAlign: "right" },
  // The name beside it wraps instead of cutting the figure.
  value: { ...typography.metric, flexShrink: 0, fontSize: 21, lineHeight: 26, letterSpacing: -0.4 },
  spark: { flex: 1, flexDirection: "row", alignItems: "flex-end", gap: 3, height: 26 },
  sparkBar: { flex: 1, maxWidth: 14, borderRadius: 2 },
  shiftHead: { flexDirection: "row", gap: spacing.md },
  pairs: { flexDirection: "row", gap: spacing.sm, paddingTop: spacing.sm },
  pair: { flex: 1, alignItems: "center", gap: spacing.xs },
  pairBars: { height: 104, flexDirection: "row", alignItems: "flex-end", gap: 2 },
  pairBar: { width: 12, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  card: {
    borderCurve: "continuous", borderRadius: layout.radius,
    padding: spacing.lg,
    gap: spacing.md,
  },
  grid: { gap: 6 },
  gridRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  rowLabel: { width: 82, fontFamily: fonts.medium },
  cell: { flex: 1, minWidth: 0, alignItems: "stretch", gap: 2 },
  // A row is one target: every day in it opens the same report.
  dayTarget: { minHeight: layout.touchTarget, justifyContent: "center" },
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
