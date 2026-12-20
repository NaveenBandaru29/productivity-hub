import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Line, Path } from "react-native-svg";
import { spacing, typography } from "../../hub/design";
import { Touch } from "../../hub/motion";
import { useColors } from "../../hub/ui";
import { seriesColors } from "./palette";

export type Point = { key: string; label: string; value: number };

/** One 2px line with a tap readout and an 8px marker on the selected point. */
export function TrendLine({
  points,
  name,
  format,
}: {
  points: Point[];
  name: string;
  format: (minor: number) => string;
}) {
  const c = useColors();
  const color = (c.dark ? seriesColors.dark : seriesColors.light)[0];
  const [width, setWidth] = useState(0);
  const [selected, setSelected] = useState(points.length - 1);
  const height = 120;
  const pad = 8;
  const max = Math.max(1, ...points.map((p) => p.value));
  const step = points.length > 1 ? (width - pad * 2) / (points.length - 1) : 0;
  const xy = points.map((p, i) => [pad + i * step, height - pad - (p.value / max) * (height - pad * 2)] as const);
  const d = xy.map(([x, y], i) => (i ? "L" : "M") + x + "," + y).join(" ");
  const active = points[selected];
  return (
    <View style={{ gap: spacing.sm }}>
      <Text style={[typography.caption, { color: c.fg }]}>
        {active ? name + " · " + active.label + ": " + format(active.value) : name}
      </Text>
      <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height: height + 22 }}>
        {width > 0 && (
          <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Svg width={width} height={height}>
              <Line x1={0} x2={width} y1={height - pad} y2={height - pad} stroke={c.border} strokeWidth={1} />
              {active && (
                <Line
                  x1={xy[selected][0]}
                  x2={xy[selected][0]}
                  y1={0}
                  y2={height - pad}
                  stroke={c.border}
                  strokeWidth={1}
                />
              )}
              <Path d={d} stroke={color} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
              {active && (
                <Circle
                  cx={xy[selected][0]}
                  cy={xy[selected][1]}
                  r={5}
                  fill={color}
                  stroke={c.surface}
                  strokeWidth={2}
                />
              )}
            </Svg>
          </View>
        )}
        <View style={[StyleSheet.absoluteFill, styles.hits]}>
          {points.map((p, i) => (
            <Touch
              key={p.key}
              accessibilityRole="button"
              accessibilityLabel={p.label + ": " + format(p.value)}
              accessibilityState={{ selected: i === selected }}
              onPress={() => setSelected(i)}
              onHoverIn={() => setSelected(i)}
              style={styles.hit}
            >
              <Text
                numberOfLines={1}
                style={[typography.caption, { color: i === selected ? c.fg : c.muted, fontSize: 11 }]}
              >
                {p.label}
              </Text>
            </Touch>
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hits: { flexDirection: "row" },
  hit: { flex: 1, justifyContent: "flex-end", alignItems: "center" },
});
