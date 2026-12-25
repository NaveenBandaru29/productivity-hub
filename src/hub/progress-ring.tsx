import React, { useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { fonts } from "./design";
import { fill, useQuietMotion } from "./motion";
import { useColors } from "./theme";

const Ring = Animated.createAnimatedComponent(Circle);
// A running timer moves its ring once a second. A linear glide that lasts the
// whole second keeps the sweep moving steadily instead of stepping.
const tickTiming = {
  duration: 1000,
  easing: Easing.linear,
  reduceMotion: ReduceMotion.System,
};

/** A slim track that fills on the UI thread. Its row carries the accessible value. */
export function FillBar({ value }: { value: number }) {
  const c = useColors();
  const quiet = useQuietMotion();
  const share = Math.max(0, Math.min(1, value));
  const progress = useSharedValue(share);
  useEffect(() => {
    progress.set(quiet ? share : withSpring(share, fill));
  }, [progress, quiet, share]);
  const style = useAnimatedStyle(() => ({
    transform: [{ scaleX: progress.get() }],
  }));
  return (
    <View style={[styles.track, { backgroundColor: c.track }]}>
      <Animated.View
        style={[styles.bar, { backgroundColor: c.accent }, style]}
      />
    </View>
  );
}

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
  continuous = false,
}: {
  /** 0–1 */
  value: number;
  size?: number;
  stroke?: number;
  /** Text inside the ring, for example "62%". */
  label?: string;
  accessibilityLabel?: string;
  /** Set while a timer ticks, so each small step glides into the next. */
  continuous?: boolean;
}) {
  const c = useColors();
  const quiet = useQuietMotion();
  const clamped = Math.max(0, Math.min(1, value));
  const compact = size <= 60;
  const radius = compact ? (size * 22) / 56 : (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = useSharedValue(clamped);
  useEffect(() => {
    // Only small forward steps glide; a reset or phase change still settles quickly.
    const step = clamped - progress.get();
    const tick = continuous && step > 0 && step < 0.05;
    progress.set(
      quiet ? clamped : tick ? withTiming(clamped, tickTiming) : withSpring(clamped, fill),
    );
  }, [clamped, quiet, progress, continuous]);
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
          // The ring keeps its size, so its number can only grow so far.
          maxFontSizeMultiplier={1.3}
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

const styles = StyleSheet.create({
  track: { height: 6, borderRadius: 3, overflow: "hidden" },
  bar: { height: 6, borderRadius: 3, transformOrigin: "left center" },
});
