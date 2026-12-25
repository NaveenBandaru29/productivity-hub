import React, { useEffect, useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import Svg, { Line, Path } from "react-native-svg";
import { tone } from "../hub/accent";
import { CountText } from "../hub/count-text";
import { fonts, glow, layout, spacing, typography } from "../hub/design";
import { formatDate } from "../hub/format-date";
import { Touch, fill, snappy, useQuietMotion } from "../hub/motion";
import { useColors } from "../hub/theme";
import { localDay } from "../reminders/model";
import type { WeeklyInput } from "./metrics";
import type { MetricView } from "./overview";

const plot = 132;
/** Room above the line for a marker at the very top. */
const head = 14;

/** Ink of the plotting panel: dark in both themes, in the accent's hue. */
export function usePanelInk() {
  const { accentFill, dark } = useColors();
  return useMemo(
    () => ({
      ground: tone(accentFill, dark ? 0.235 : 0.265, 0.042),
      raised: tone(accentFill, dark ? 0.31 : 0.345, 0.05),
      area: tone(accentFill, dark ? 0.33 : 0.37, 0.062),
      grid: tone(accentFill, dark ? 0.35 : 0.39, 0.04),
      line: tone(accentFill, 0.84, 0.09),
      ink: tone(accentFill, 0.98, 0.01),
      soft: tone(accentFill, 0.83, 0.03),
    }),
    [accentFill, dark],
  );
}

const long = (date: string) => localDay(date).toLocaleDateString(undefined, { weekday: "long" });

/**
 * The week on one line: how full each day was. Choosing a day moves the marker
 * there and reads out what every tool recorded on it.
 */
export function WeekPanel({
  views,
  input,
  days,
  busiest,
  range,
}: {
  views: MetricView[];
  input: WeeklyInput;
  days: { date: string; share: number }[];
  busiest: string | null;
  range: string;
}) {
  const p = usePanelInk();
  const quiet = useQuietMotion();
  const [width, setWidth] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const found = days.findIndex((d) => d.date === (picked ?? busiest));
  const at = found < 0 ? days.length - 1 : found;
  const date = days[at]?.date ?? input.today;
  const slot = width / Math.max(1, days.length);
  const points = days.map((d, i) => [slot * (i + 0.5), head + (plot - head) * (1 - d.share)] as const);
  const line = points.map(([x, y], i) => (i ? "L" : "M") + x + " " + y).join(" ");

  const x = useSharedValue(0);
  const y = useSharedValue(plot);
  const drawn = useSharedValue(quiet ? 1 : 0);
  const [toX, toY] = points[at] ?? [0, plot];
  useEffect(() => {
    if (!width) return;
    // The first position is where the line is drawn from, not a trip across it.
    const jump = quiet || x.get() === 0;
    x.set(jump ? toX : withSpring(toX, snappy));
    y.set(jump ? toY : withSpring(toY, snappy));
    drawn.set(quiet ? 1 : withSpring(1, fill));
  }, [drawn, quiet, toX, toY, width, x, y]);
  const rise = useAnimatedStyle(() => ({ transform: [{ scaleY: Math.max(0.001, drawn.get()) }] }));
  const rule = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  const mark = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.get() },
      { translateY: plot + (y.get() - plot) * drawn.get() },
    ],
  }));

  const readings = views.flatMap(({ module, metric, summary }) => {
    const value = summary.week[at]?.value;
    if (!value) return [];
    const format = metric.counting?.(value, input) ?? ((v: number) => metric.format(v, input));
    return [{ id: module.id, value, format, name: metric.short }];
  });
  const title =
    date !== busiest
      ? long(date)
      : date === input.today
        ? "Today is your fullest day so far"
        : long(date) + " was your fullest day";
  return (
    <View style={styles.panel}>
      <View style={styles.head}>
        <Text accessibilityRole="header" maxFontSizeMultiplier={1.5} style={[typography.display, { color: p.ink, flex: 1 }]}>
          Insights
        </Text>
        <Text style={[typography.numeric, styles.range, { color: p.soft }]}>{range}</Text>
      </View>
      <View style={{ gap: spacing.xs }}>
        <View
          onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
          style={{ height: plot }}
        >
          {width > 0 && (
            <>
              <Svg style={StyleSheet.absoluteFill} width={width} height={plot}>
                {[head, (plot + head) / 2, plot - 0.5].map((level) => (
                  <Line key={level} x1={0} x2={width} y1={level} y2={level} stroke={p.grid} strokeWidth={1} />
                ))}
              </Svg>
              <Animated.View style={[styles.rule, { backgroundColor: p.soft }, rule]} />
              <Animated.View style={[StyleSheet.absoluteFill, styles.rise, rise]}>
                <Svg width={width} height={plot}>
                  <Path
                    d={`${line} L${points[points.length - 1][0]} ${plot} L${points[0][0]} ${plot}Z`}
                    fill={p.area}
                    fillOpacity={0.75}
                  />
                  <Path d={line} stroke={p.line} strokeWidth={2.5} fill="none" strokeLinejoin="round" strokeLinecap="round" />
                </Svg>
              </Animated.View>
              <Animated.View style={[styles.mark, { borderColor: p.ground }, mark]} />
            </>
          )}
          {/* The whole column answers, not only the point on the line. */}
          <View style={[StyleSheet.absoluteFill, styles.columns]}>
            {days.map((d, i) => (
              <Touch
                key={d.date}
                feedback
                accessibilityRole="button"
                accessibilityLabel={"Show " + long(d.date)}
                accessibilityState={{ selected: i === at }}
                onPress={() => setPicked(d.date)}
                style={styles.column}
              >
                <Text
                  maxFontSizeMultiplier={1.3}
                  style={[
                    typography.label,
                    styles.weekday,
                    i === at
                      ? { color: p.ground, backgroundColor: p.ink, fontFamily: fonts.semibold }
                      : { color: p.soft },
                  ]}
                >
                  {localDay(d.date).toLocaleDateString(undefined, { weekday: "short" })}
                </Text>
              </Touch>
            ))}
          </View>
        </View>
        <View style={{ height: 34 }} />
      </View>
      <View style={{ gap: spacing.md }}>
        {/* Read out once per day chosen, while the readings below still count. */}
        <View
          accessible
          accessibilityLiveRegion="polite"
          accessibilityLabel={[
            title,
            formatDate(date),
            ...(readings.length
              ? readings.map((r) => r.name + " " + r.format(r.value))
              : ["Nothing was recorded on this day"]),
          ].join(". ")}
          style={{ gap: 2 }}
        >
          <Text style={[typography.section, { color: p.ink }]}>
            {title}
          </Text>
          <Text style={[typography.caption, { color: p.soft }]}>
            {formatDate(date) +
              ". The line compares each day with every tool's own best day."}
          </Text>
        </View>
        {readings.length ? (
          <View style={styles.readings}>
            {readings.map((r) => (
              <View key={r.id} style={[styles.reading, { borderTopColor: p.grid }]}>
                <Text numberOfLines={1} maxFontSizeMultiplier={1.5} style={[typography.caption, { color: p.soft }]}>{r.name}</Text>
                <CountText
                  value={r.value}
                  format={r.format}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.7}
                  style={[styles.value, { color: p.ink }]}
                />
              </View>
            ))}
          </View>
        ) : (
          <Text style={[typography.body, { color: p.soft }]}>Nothing was recorded on this day.</Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { gap: spacing.xl, paddingBottom: spacing.xl },
  head: { flexDirection: "row", alignItems: "flex-end", flexWrap: "wrap", gap: spacing.sm },
  range: { paddingBottom: 6 },
  rise: { transformOrigin: "bottom" },
  rule: { position: "absolute", top: 0, bottom: 0, left: -0.5, width: 1, opacity: 0.5 },
  // Gold marks the day being read.
  mark: {
    position: "absolute",
    left: -8,
    top: -8,
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 3,
    backgroundColor: glow.sun,
  },
  columns: { flexDirection: "row", bottom: -38 },
  column: { flex: 1, minWidth: 0, justifyContent: "flex-end", alignItems: "center", minHeight: layout.touchTarget },
  weekday: { minWidth: 40, textAlign: "center", paddingVertical: 5, borderRadius: 14, overflow: "hidden" },
  readings: { flexDirection: "row", flexWrap: "wrap", columnGap: spacing.md, rowGap: spacing.md },
  reading: { flexGrow: 1, flexBasis: "29%", minWidth: 88, borderTopWidth: 1, paddingTop: spacing.sm, gap: 1 },
  value: { fontFamily: fonts.headline, fontSize: 18, lineHeight: 24, letterSpacing: -0.3, fontVariant: ["tabular-nums"] },
});
