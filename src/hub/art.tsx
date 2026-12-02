import React from "react";
import Svg, { Circle, Line } from "react-native-svg";
import { StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { mixColor } from "./accent";
import { layout, spacing, typography } from "./design";
import { formatDate } from "./format-date";
import { clockTime, formatTime } from "./format-time";
import { useTimeFormat } from "./storage";
import { useColors } from "./theme";

function coordinate(angle: number, distance: number) {
  return {
    x: 50 + Math.sin(angle * Math.PI / 180) * distance,
    y: 50 - Math.cos(angle * Math.PI / 180) * distance,
  };
}

function Dial({ hour, minute, ink }: { hour: number; minute: number; ink: string }) {
  const short = coordinate(hour * 30 + minute / 2, 19);
  const long = coordinate(minute * 6, 30);
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
      <Svg width={78} height={78} viewBox="0 0 100 100">
        <Circle cx={50} cy={50} r={48} stroke={ink} strokeOpacity={0.35} fill="none" />
        {Array.from({ length: 12 }, (_, i) => {
          const start = coordinate(i * 30, 37);
          const end = coordinate(i * 30, i % 3 === 0 ? 43 : 40);
          return <Line key={i} x1={start.x} x2={end.x} y1={start.y} y2={end.y}
            stroke={ink} strokeOpacity={i % 3 === 0 ? 0.95 : 0.5} strokeLinecap="round" />;
        })}
        <Line x1={50} y1={50} x2={short.x} y2={short.y} stroke={ink} strokeWidth={3.5} strokeLinecap="round" />
        <Line x1={50} y1={50} x2={long.x} y2={long.y} stroke={ink} strokeWidth={2} strokeLinecap="round" />
        <Circle cx={50} cy={50} r={3} fill={ink} />
      </Svg>
    </View>
  );
}

export function DayCover({ now }: { now: Date }) {
  const { width, fontScale } = useWindowDimensions();
  const { accentFill } = useColors();
  const timeFormat = useTimeFormat();
  const surface = mixColor(accentFill, "#14211D", 0.62);
  const ink = mixColor(accentFill, "#FFFFFF", 0.85);
  const hour = now.getHours();
  const minute = now.getMinutes();
  return (
    <View style={[styles.cover, { backgroundColor: surface, borderColor: surface }]}>
      <View style={styles.info}>
        <Text style={[styles.weekday, { color: ink }]}>
          {now.toLocaleDateString(undefined, { weekday: "long" })}
        </Text>
        <Text style={styles.date}>{formatDate(now)}</Text>
        <Text style={[styles.time, { color: ink }]}>
          {formatTime(clockTime(hour, minute), timeFormat)}
        </Text>
      </View>
      {width / fontScale >= 322 && <Dial hour={hour} minute={minute} ink={ink} />}
    </View>
  );
}

const styles = StyleSheet.create({
  cover: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 116,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.xl,
    gap: spacing.lg,
    borderRadius: layout.radius,
    borderWidth: 1,
  },
  info: { flex: 1, minWidth: 0, gap: spacing.xs },
  weekday: { ...typography.caption, fontWeight: "600" },
  date: { fontSize: 27, lineHeight: 34, letterSpacing: -0.8, fontWeight: "700", color: "#FFFFFF" },
  time: { ...typography.caption, fontVariant: ["tabular-nums"] },
});
