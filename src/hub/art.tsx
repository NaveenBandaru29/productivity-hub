import React from "react";
import Svg, { Circle, Line } from "react-native-svg";
import { StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { fonts, spacing, typography } from "./design";
import { clockTime, formatTime } from "./format-time";
import { useTimeFormat } from "./storage";
import { useColors } from "./theme";

function coordinate(angle: number, distance: number) {
  return {
    x: 50 + Math.sin((angle * Math.PI) / 180) * distance,
    y: 50 - Math.cos((angle * Math.PI) / 180) * distance,
  };
}

/**
 * A tiny working clock face. Below 44 px the minute ticks are dropped: at that
 * size they turn into dust, and the hands carry the reading on their own.
 */
function Dial({
  hour,
  minute,
  ink,
  size = 54,
}: {
  hour: number;
  minute: number;
  ink: string;
  size?: number;
}) {
  const detailed = size >= 44;
  const short = coordinate(hour * 30 + minute / 2, 18);
  const long = coordinate(minute * 6, 29);
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden
    >
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Circle
          cx={50}
          cy={50}
          r={47}
          stroke={ink}
          strokeOpacity={0.22}
          fill="none"
        />
        {detailed &&
          Array.from({ length: 12 }, (_, i) => {
            const start = coordinate(i * 30, 36);
            const end = coordinate(i * 30, i % 3 === 0 ? 42 : 39);
            return (
              <Line
                key={i}
                x1={start.x}
                x2={end.x}
                y1={start.y}
                y2={end.y}
                stroke={ink}
                strokeOpacity={i % 3 === 0 ? 0.9 : 0.4}
                strokeLinecap="round"
              />
            );
          })}
        <Line
          x1={50}
          y1={50}
          x2={short.x}
          y2={short.y}
          stroke={ink}
          strokeWidth={detailed ? 3 : 4}
          strokeLinecap="round"
        />
        <Line
          x1={50}
          y1={50}
          x2={long.x}
          y2={long.y}
          stroke={ink}
          strokeWidth={detailed ? 1.6 : 2.4}
          strokeLinecap="round"
        />
        <Circle cx={50} cy={50} r={2.6} fill={ink} />
      </Svg>
    </View>
  );
}

export function greetingFor(hour: number) {
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

/**
 * The clock, kept where a timestamp belongs: at the end of the page title.
 * A hairline pill holds the time and a small working dial, so a glance still
 * gives the hour without spending a masthead block on it.
 */
export function ClockStamp({ now }: { now: Date }) {
  const { width, fontScale } = useWindowDimensions();
  const c = useColors();
  const timeFormat = useTimeFormat();
  const hour = now.getHours();
  const minute = now.getMinutes();
  const time = formatTime(clockTime(hour, minute), timeFormat);
  const roomy = width / fontScale >= 420;
  return (
    <View
      style={[
        styles.stamp,
        { backgroundColor: c.surface, borderColor: c.border },
      ]}
    >
      <Text
        accessibilityLabel={"Current time " + time}
        style={[styles.time, { color: c.fg }]}
      >
        {time}
      </Text>
      {roomy && (
        <>
          <View style={[styles.divider, { backgroundColor: c.border }]} />
          <Dial hour={hour} minute={minute} ink={c.accent} size={22} />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  stamp: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  time: {
    ...typography.numeric,
    fontFamily: fonts.bold,
    fontSize: 16,
    lineHeight: 20,
    letterSpacing: -0.2,
  },
  divider: { width: StyleSheet.hairlineWidth, height: 16 },
});
