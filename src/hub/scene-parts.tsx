import React, { createContext, useContext, useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import { useQuietMotion } from "./motion";

/** Thumbnails draw the same land smaller, so they never hold a full-size picture. */
export const SceneScale = createContext(1);

/** Ridges drawn on a 400 by 168 field and stretched to the screen's width. */
export function Land({ paths }: { paths: [d: string, fill: string][] }) {
  return (
    <Svg
      style={StyleSheet.absoluteFill}
      width="100%"
      height="100%"
      viewBox="0 0 400 168"
      preserveAspectRatio="none"
    >
      {paths.map(([d, fill]) => (
        <Path key={d} d={d} fill={fill} />
      ))}
    </Svg>
  );
}

/** Something standing on a ridge. It keeps its proportions at any width. */
export function Prop({
  x,
  bottom,
  size,
  children,
}: {
  x: number;
  bottom: number;
  size: readonly [width: number, height: number];
  children: React.ReactNode;
}) {
  const [width, height] = size;
  const scale = useContext(SceneScale);
  return (
    <View
      style={[
        styles.prop,
        { left: `${x}%`, bottom: bottom * scale, marginLeft: (-width / 2) * scale },
      ]}
    >
      <Svg width={width * scale} height={height * scale} viewBox={`0 0 ${width} ${height}`}>
        {children}
      </Svg>
    </View>
  );
}

// Each wave repeats every 200 units, so the strip slides by half its width
// and starts again without a seam.
const wave = (y: number, h: number) =>
  `M0 ${y}` +
  [0, 200, 400, 600].map((x) => ` C${x + 50} ${y - h} ${x + 60} ${y - h} ${x + 100} ${y} S${x + 150} ${y + h} ${x + 200} ${y}`).join("") +
  " V260 H0Z";

export function Sea({ y, h, fill, seconds, moving }: { y: number; h: number; fill: string; seconds: number; moving: boolean }) {
  const quiet = useQuietMotion();
  const scale = useContext(SceneScale);
  const drift = useSharedValue(0);
  const still = quiet || !moving;
  useEffect(() => {
    if (still) {
      cancelAnimation(drift);
      return;
    }
    drift.set(0);
    // One swell on arrival, then still water: an endless drift keeps the phone
    // drawing every frame for as long as the page is open.
    drift.set(withTiming(1, { duration: seconds * 300, easing: Easing.out(Easing.cubic) }));
    return () => cancelAnimation(drift);
  }, [drift, seconds, still]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: `${-25 * drift.get()}%` }] }));
  return (
    <Animated.View style={[styles.sea, { height: 260 * scale }, style]}>
      <Svg width="100%" height="100%" viewBox="0 0 800 260" preserveAspectRatio="none">
        <Path d={wave(y, h)} fill={fill} />
      </Svg>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  prop: { position: "absolute" },
  sea: { position: "absolute", left: 0, top: 0, width: "200%" },
});
