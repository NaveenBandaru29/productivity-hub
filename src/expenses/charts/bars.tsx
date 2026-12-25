import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Line, Path } from "react-native-svg";
import { spacing, typography } from "../../hub/design";
import { Touch } from "../../hub/motion";
import { useColors } from "../../hub/ui";
import { seriesColors } from "./palette";

export type BarGroup = { key: string; label: string; values: number[] };

/** Bar with 4px rounded top anchored to the baseline. */
function barPath(x: number, w: number, base: number, h: number) {
  const r = Math.min(4, w / 2, h);
  const top = base - h;
  return `M${x},${base} L${x},${top + r} Q${x},${top} ${x + r},${top} L${x + w - r},${top} Q${x + w},${top} ${x + w},${top + r} L${x + w},${base} Z`;
}

/**
 * Grouped bars (one bar per series per period) on one axis. Tap a period to
 * read its values; the latest period is selected first.
 */
export function GroupedBars({
  groups,
  series,
  format,
}: {
  groups: BarGroup[];
  series: string[];
  format: (minor: number) => string;
}) {
  const c = useColors();
  const colors = c.dark ? seriesColors.dark : seriesColors.light;
  const [width, setWidth] = useState(0);
  const [selected, setSelected] = useState(groups.length - 1);
  const height = 140;
  const max = Math.max(1, ...groups.flatMap((g) => g.values));
  const slot = groups.length ? width / groups.length : 0;
  const bar = Math.max(4, Math.min(18, (slot - 12) / series.length - 2));
  const active = groups[Math.min(selected, groups.length - 1)];
  return (
    <View style={{ gap: spacing.sm }}>
      <View style={styles.legend}>
        {series.map((name, i) => (
          <View key={name} style={styles.key}>
            <View style={[styles.swatch, { backgroundColor: colors[i] }]} />
            <Text style={[typography.caption, { color: c.fg, flexShrink: 1 }]}>
              {name}
              {active ? ": " + format(active.values[i]) : ""}
            </Text>
          </View>
        ))}
        {active && <Text style={[typography.caption, { color: c.muted }]}>{active.label}</Text>}
      </View>
      <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height: height + 22 }}>
        {width > 0 && (
          <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Svg width={width} height={height + 1}>
              <Line x1={0} x2={width} y1={height} y2={height} stroke={c.border} strokeWidth={1} />
              {groups.map((g, gi) => {
                const inner = series.length * bar + (series.length - 1) * 2;
                const x0 = gi * slot + (slot - inner) / 2;
                return g.values.map((v, si) => {
                  const h = v ? Math.max(2, (v / max) * (height - 8)) : 0;
                  return h ? (
                    <Path
                      key={g.key + si}
                      d={barPath(x0 + si * (bar + 2), bar, height, h)}
                      fill={colors[si]}
                      opacity={gi === selected ? 1 : 0.55}
                    />
                  ) : null;
                });
              })}
            </Svg>
          </View>
        )}
        <View style={[StyleSheet.absoluteFill, styles.hits]}>
          {groups.map((g, gi) => (
            <Touch
              key={g.key}
              accessibilityRole="button"
              accessibilityLabel={g.label + ": " + series.map((s, i) => s + " " + format(g.values[i])).join(", ")}
              accessibilityState={{ selected: gi === selected }}
              onPress={() => setSelected(gi)}
              onHoverIn={() => setSelected(gi)}
              style={styles.hit}
            >
              <Text
                numberOfLines={1}
                style={[typography.caption, { color: gi === selected ? c.fg : c.muted, fontSize: 11 }]}
              >
                {g.label}
              </Text>
            </Touch>
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  legend: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.md,
    alignItems: "center",
  },
  key: { maxWidth: "100%", flexDirection: "row", alignItems: "center", gap: 6 },
  swatch: { width: 10, height: 10, borderRadius: 3 },
  hits: { flexDirection: "row" },
  hit: { flex: 1, justifyContent: "flex-end", alignItems: "center" },
});
