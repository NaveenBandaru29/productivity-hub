import React, { useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import Animated, {
  useAnimatedProps,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { fonts } from "./design";
import { slideTiming, useQuietMotion } from "./motion";
import { useColors } from "./theme";

const Ring = Animated.createAnimatedComponent(Circle);

/**
 * A single-value instrument: one ring, one number. The sweep starts from the
 * top and travels clockwise, so the value reads like a dial rather than a chart.
 */
export function ProgressRing({
  value,
  size = 96,
  stroke = 4,
  label,
  accessibilityLabel,
}: {
  /** 0–1 */
  value: number;
  size?: number;
  stroke?: number;
  /** Text inside the ring, for example "62%". */
  label?: string;
  accessibilityLabel?: string;
}) {
  const c = useColors();
  const quiet = useQuietMotion();
  const clamped = Math.max(0, Math.min(1, value));
  const compact = size <= 60;
  const radius = compact ? (size * 22) / 56 : (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = useSharedValue(clamped);
  useEffect(() => {
    progress.set(quiet ? clamped : withTiming(clamped, slideTiming));
  }, [clamped, quiet, progress]);
  const animated = useAnimatedProps(() => ({
    strokeDashoffset: circumference * (1 - progress.get()),
  }));
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{
        min: 0,
        max: 100,
        now: Math.round(clamped * 100),
      }}
      style={{
        width: size,
        height: size,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Svg
        width={size}
        height={size}
        aria-hidden
        style={StyleSheet.absoluteFill}
      >
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={c.track}
          strokeWidth={stroke}
          fill="none"
        />
        <Ring
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={c.accent}
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={circumference}
          animatedProps={animated}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      {label !== undefined && (
        <Text
          aria-hidden
          style={{
            fontFamily: compact ? fonts.medium : fonts.bold,
            fontSize: compact ? 12 : Math.max(15, Math.round(size * 0.16)),
            letterSpacing: compact ? 0.2 : -0.3,
            color: c.fg,
            fontVariant: ["tabular-nums"],
          }}
        >
          {label}
        </Text>
      )}
    </View>
  );
}
