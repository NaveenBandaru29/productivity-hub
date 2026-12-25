import React, { useEffect } from "react";
import { View, useWindowDimensions } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Animated, {
  cancelAnimation,
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { layout, spacing } from "./design";
import { useQuietMotion } from "./motion";
import { useColors } from "./theme";

export function Skeleton({
  heights,
  label,
}: {
  heights: readonly number[];
  label: string;
}) {
  const c = useColors(),
    quiet = useQuietMotion(),
    opacity = useSharedValue(0.6);
  useEffect(() => {
    opacity.set(
      quiet ? 0.6 : withRepeat(withTiming(0.95, { duration: 950 }), -1, true),
    );
    return () => cancelAnimation(opacity);
  }, [opacity, quiet]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label}>
      <Animated.View style={[{ gap: spacing.md }, style]}>
        {heights.map((height, index) => (
          <View
            key={index}
            style={{
              height,
              width: index === 0 ? "38%" : "100%",
              borderRadius: index === 0 ? layout.controlRadius : layout.radius,
              backgroundColor: c.track,
            }}
          />
        ))}
      </Animated.View>
    </View>
  );
}

// Match the incoming route while fonts, local data or a route chunk are
// unavailable. Cached screens render immediately, with no artificial delay.
const shapes: Record<string, [string, number[]]> = {
  index: ["Today", [36, 100, 166, 96]],
  apps: ["Apps", [36, 78, 78, 78, 78]],
  insights: ["Insights", [36, 218, 138, 180]],
  settings: ["Settings", [36, 64, 144, 112]],
  reminders: ["Reminders", [36, 108, 68, 68, 68]],
  edit: ["Reminder", [36, 126, 166, 48]],
  water: ["Water", [36, 48, 196, 192]],
  steps: ["Steps", [36, 320, 280]],
  expenses: ["Finance", [36, 48, 168, 162, 172]],
  entry: ["Transaction", [36, 48, 80, 120, 48]],
  account: ["Account", [36, 160, 172]],
  categories: ["Categories", [36, 48, 120, 120]],
  pomodoro: ["Pomodoro", [36, 420, 126]],
  calendar: ["Calendar", [36, 108, 80, 166]],
  event: ["Event", [36, 80, 166, 48]],
  todo: ["To-do", [36, 50, 44, 128, 128]],
  task: ["Task", [36, 50, 112, 48, 48]],
  wellbeing: ["Digital Wellbeing", [36, 48, 164, 148]],
  notes: ["Notes", [50, 36, 128, 110, 100]],
  note: ["Note", [40, 28, 14, 14, 14, 14]],
};
export function ScreenSkeleton({ route = "index" }: { route?: string }) {
  const c = useColors();
  const { width } = useWindowDimensions();
  const page = route.includes("/settings/")
    ? "settings"
    : (route.split("/").pop()?.split(".")[0] ?? "");
  const [name, heights] = shapes[page] ?? shapes.index;
  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: c.bg, overflow: "hidden" }}
    >
      <View
        style={{
          width: "100%",
          alignSelf: "center",
          maxWidth:
            page === "note" || page === "edit" ? layout.formWidth : 1000,
          padding: width < 600 ? spacing.lg : spacing.xxl,
          gap: spacing.xl,
        }}
      >
        <Skeleton label={"Loading " + name} heights={heights} />
      </View>
    </SafeAreaView>
  );
}
