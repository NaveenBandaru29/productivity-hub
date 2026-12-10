import React, { useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import Animated, {
  Easing,
  useAnimatedProps,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { fonts, motion } from "./design";
import { useQuietMotion } from "./motion";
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
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = quiet
      ? clamped
      : withTiming(clamped, {
          duration: motion.slow,
          easing: Easing.out(Easing.cubic),
        });
  }, [clamped, quiet, progress]);
  const animated = useAnimatedProps(() => ({
    strokeDashoffset: circumference * (1 - progress.value),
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
          stroke={c.muted}
          strokeOpacity={0.3}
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
            fontFamily: fonts.bold,
            fontSize: Math.max(15, Math.round(size * 0.16)),
            letterSpacing: -0.3,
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
