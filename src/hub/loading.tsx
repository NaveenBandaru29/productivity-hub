import React, { useEffect } from "react";
import { Image, useColorScheme, useWindowDimensions, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  ReduceMotion,
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { layout, spacing } from "./design";
import { useQuietMotion } from "./motion";
import { useColors } from "./ui";

export function Skeleton({ heights, label }: { heights: readonly number[]; label: string }) {
  const c = useColors(),
    quiet = useQuietMotion(),
    opacity = useSharedValue(0.6);
  useEffect(() => {
    opacity.value = quiet
      ? 0.6
      : withRepeat(withTiming(0.95, { duration: 950 }), -1, true);
    return () => cancelAnimation(opacity);
  }, [opacity, quiet]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
    >
      <Animated.View style={[{ gap: spacing.md }, style]}>
        {heights.map((height, index) => (
          <View
            key={index}
            style={{
              height,
              width: index === 0 ? "38%" : "100%",
              borderRadius: index === 0 ? layout.controlRadius : layout.radius,
              backgroundColor: c.border,
            }}
          />
        ))}
      </Animated.View>
    </View>
  );
}

// Match the native launch screen while the hub reads its saved preferences.
const launchArtwork = {
  light: { background: "#F6F5EB", image: require("../../assets/brand/launch/light.png") },
  dark: { background: "#153B32", image: require("../../assets/brand/launch/dark.png") },
};

export function LoadingHome() {
  const artwork = launchArtwork[useColorScheme() === "dark" ? "dark" : "light"];
  const { width, height } = useWindowDimensions();
  const size = Math.max(0, Math.min(176, width - 32, height - 32));
  const quiet = useQuietMotion();
  const progress = useSharedValue(quiet ? 1 : 0);

  useEffect(() => {
    progress.value = quiet ? 1 : withTiming(1, {
      duration: 180,
      easing: Easing.out(Easing.cubic),
      reduceMotion: ReduceMotion.System,
    });
    return () => cancelAnimation(progress);
  }, [progress, quiet]);

  const reveal = useAnimatedStyle(() => ({
    opacity: 0.94 + 0.06 * progress.value,
    transform: [{ scale: 0.985 + 0.015 * progress.value }],
  }));

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Opening Minimal Productivity Hub"
      style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: artwork.background }}
    >
      <Animated.View style={quiet ? undefined : reveal}>
        <Image
          accessible={false}
          source={artwork.image}
          resizeMode="contain"
          fadeDuration={0}
          style={{ width: size, height: size }}
        />
      </Animated.View>
    </View>
  );
}
