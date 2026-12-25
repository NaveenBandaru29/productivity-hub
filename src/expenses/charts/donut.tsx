import { useState } from "react";
import { Platform, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Svg, { Circle, G } from "react-native-svg";
import { spacing, typography } from "../../hub/design";
import { Touch } from "../../hub/motion";
import { useColors } from "../../hub/ui";
import { otherGray } from "./palette";
import { percent, percentText } from "../money";

export type Slice = { key: string; label: string; amount: number; color: string };

/**
 * Tapping a slice selects it. A second tap or a legend press opens details.
 * Group the tail without dropping its contribution to the total or percentages.
 */
export function Donut({
  slices: all,
  format,
  title,
  onOpen,
}: {
  slices: Slice[];
  format: (minor: number) => string;
  title: string;
  onOpen?: (key: string) => void;
}) {
  const c = useColors();
  const { width, fontScale } = useWindowDimensions();
  // At large text sizes the figures take a second line, so the name stays whole.
  const stacked = width / fontScale < 280;
  const [selected, setSelected] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const more = !expanded && all.length > 5 ? {
    key: "__other",
    label: "Other categories",
    amount: all.slice(5).reduce((sum, item) => sum + item.amount, 0),
    color: c.dark ? otherGray.dark : otherGray.light,
  } : null;
  const slices = more ? [...all.slice(0, 5), more] : all;
  const total = all.reduce((s, x) => s + x.amount, 0);
  const size = 168;
  const stroke = 22;
  const r = (size - stroke) / 2;
  const circumference = 2 * Math.PI * r;
  // A 2px surface gap between segments.
  const gap = slices.length > 1 ? 2 : 0;
  // Each segment starts where the previous ones end.
  const starts = slices.map((_, i) =>
    slices.slice(0, i).reduce((sum, x) => sum + (total ? (x.amount / total) * circumference : 0), 0),
  );
  const active = slices.find((s) => s.key === selected);
  function choose(slice: Slice, fromLegend = false) {
    if (slice === more) {
      setExpanded(true);
      setSelected(null);
    } else if (onOpen && (fromLegend || selected === slice.key)) {
      onOpen(slice.key);
    } else {
      setSelected(slice.key);
    }
  }
  return (
    <View style={styles.wrap}>
      <View style={{ width: size, height: size }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {/* Rotate the ring so the first slice starts at 12 o'clock. */}
        <Svg width={size} height={size} style={styles.ring}>
          <G>
            <Circle cx={size / 2} cy={size / 2} r={r} stroke={c.track} strokeWidth={stroke} fill="none" />
            {slices.map((s, i) => {
              const length = total ? (s.amount / total) * circumference : 0;
              const dash = Math.max(0, length - gap);
              return (
                <Circle
                  key={s.key}
                  cx={size / 2}
                  cy={size / 2}
                  r={r}
                  stroke={s.color}
                  strokeWidth={active && s.key !== selected ? stroke - 6 : stroke}
                  strokeDasharray={`${dash} ${circumference - dash}`}
                  strokeDashoffset={-starts[i]}
                  fill="none"
                  // On web, react-native-svg turns onPress into responder props the DOM rejects.
                  {...(Platform.OS === "web"
                    ? { onClick: () => choose(s) }
                    : { onPress: () => choose(s) })}
                />
              );
            })}
          </G>
        </Svg>
        <View style={[StyleSheet.absoluteFill, styles.center]} pointerEvents="none">
          <Text style={[typography.caption, { color: c.muted }]} numberOfLines={1}>
            {active ? active.label : title}
          </Text>
          <Text style={[typography.bodyStrong, { color: c.fg }]} numberOfLines={1} adjustsFontSizeToFit>
            {format(active ? active.amount : total)}
          </Text>
          {active && (
            <Text style={[typography.caption, { color: c.muted }]}>
              {percentText(percent(active.amount, total))}
            </Text>
          )}
        </View>
      </View>
      <View style={styles.legend}>
        {slices.map((s) => (
          <Touch
            key={s.key}
            accessibilityRole="button"
            accessibilityLabel={
              s.label + ", " + format(s.amount) + ", " + percentText(percent(s.amount, total)) +
              (s === more ? ". Show all categories" : onOpen ? ". Open transactions" : "")
            }
            accessibilityState={{ selected: s.key === selected }}
            onPress={() => choose(s, true)}
            onHoverIn={() => setSelected(s.key)}
            style={[styles.item, stacked && styles.stacked, s.key === selected && { backgroundColor: c.wash }]}
          >
            <View style={[styles.dot, { backgroundColor: s.color }]} />
            <Text style={[typography.body, { color: c.fg, flexGrow: 1, flexShrink: 1, flexBasis: stacked ? "80%" : 0 }]} numberOfLines={1}>
              {s.label}
            </Text>
            <Text style={[typography.caption, { color: c.muted }]}>
              {percentText(percent(s.amount, total))}
            </Text>
            <Text style={[typography.bodyStrong, { color: c.fg }]}>{format(s.amount)}</Text>
          </Touch>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  ring: { transform: [{ rotate: "-90deg" }] },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: spacing.lg, alignItems: "center" },
  center: { alignItems: "center", justifyContent: "center", paddingHorizontal: 30 },
  legend: { flex: 1, minWidth: 220, gap: 2 },
  item: { flexDirection: "row", alignItems: "center", gap: spacing.sm, minHeight: 40, paddingHorizontal: spacing.xs, borderRadius: 10 },
  stacked: { flexWrap: "wrap", rowGap: 0, paddingVertical: spacing.xs },
  dot: { width: 10, height: 10, borderRadius: 5 },
});
