import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { AppState, StyleSheet, View, useWindowDimensions } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  type SharedValue,
} from "react-native-reanimated";
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import { glow, parallax, springs } from "./design";
import { bouncy, useQuietMotion } from "./motion";
import { Land, SceneScale } from "./scene-parts";
import { ToolObject, isTool, settings as toolSettings, type ToolName } from "./scene-tools";
import { scenePaint, skyPosition, type ScenePaint } from "./scene-paint";
import { useColors } from "./theme";

/**
 * The pictures at the top of the app, under one sky at the real hour. Home
 * looks out on land with the sun over it. A tool shows the thing it is for, in
 * its own colour. Every picture is built of layers, so scrolling moves them
 * apart the way distance does. Apps, Insights and Settings have none.
 */
export type SceneName = "home" | ToolName;

/** The height of the drawn land. The sky above it takes whatever is left. */
export const landHeight = 168;

export function useHour() {
  const [hour, setHour] = useState(() => new Date().getHours());
  useEffect(() => {
    const check = () => setHour(new Date().getHours());
    const timer = setInterval(check, 60000);
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") check();
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, []);
  return hour;
}

export function useScenePaint() {
  const { accentFill, dark } = useColors();
  const hour = useHour();
  return useMemo(
    () => ({ hour, ...scenePaint(accentFill, dark, hour) }),
    [accentFill, dark, hour],
  );
}

/** Colours for controls that sit on the sky instead of on the page. */
export const SkyInk = createContext<{ ink: string; soft: string; well: string } | null>(null);
export const useSkyInk = () => useContext(SkyInk);

const flowerSpots = [11, 27, 43, 71, 88] as const;

function Bloom({ open, order, x, paint }: { open: boolean; order: number; x: number; paint: ScenePaint }) {
  const quiet = useQuietMotion();
  const grow = useSharedValue(open && quiet ? 1 : 0);
  useEffect(() => {
    const to = open ? 1 : 0;
    grow.set(quiet ? to : withDelay(open ? 260 + order * 80 : 0, withSpring(to, bouncy)));
  }, [grow, open, order, quiet]);
  const style = useAnimatedStyle(() => ({
    opacity: Math.min(1, Math.max(0, grow.get() * 3)),
    transform: [{ scale: Math.max(0.01, grow.get()) }],
  }));
  return (
    <Animated.View style={[styles.prop, styles.rooted, { left: `${x}%`, bottom: order % 2 ? 40 : 50, marginLeft: -14 }, style]}>
      <Svg width={28} height={44} viewBox="0 0 28 44">
        <Path d="M14 44 V16" stroke={paint.pale} strokeWidth={2} strokeLinecap="round" />
        <Path d="M14 34 c6 0 9 -3 10 -8 c-6 0 -9 3 -10 8Z" fill={paint.pale} />
        {[0, 72, 144, 216, 288].map((turn) => (
          <Circle key={turn} cx={14} cy={7} r={4.8} fill={paint.pale} transform={`rotate(${turn} 14 12.5)`} />
        ))}
        <Circle cx={14} cy={12.5} r={3.8} fill={glow.sun} />
      </Svg>
    </Animated.View>
  );
}

/** How many of Home's flowers are open for a share of the day done. */
export function openBlooms(progress: number | null | undefined) {
  if (!progress || progress <= 0) return 0;
  if (progress >= 1) return flowerSpots.length;
  return Math.max(1, Math.floor(progress * flowerSpots.length));
}

type Plane = React.ReactNode;
type Draw = (o: {
  paint: ScenePaint;
  progress: number | null;
  moving: boolean;
}) => { far: Plane; mid: Plane; near: Plane };

const places: Record<Exclude<SceneName, ToolName>, Draw> = {
  // A meadow whose flowers open as the day's plans get done.
  home: ({ paint: p, progress }) => ({
    far: <Land paths={[["M0 66 C50 30 96 22 150 52 C196 76 250 20 312 26 C352 30 380 48 400 56 V168 H0Z", p.far]]} />,
    mid: <Land paths={[["M0 88 C70 58 130 66 200 90 C268 112 330 78 400 84 V168 H0Z", p.mid]]} />,
    near: (
      <>
        <Land paths={[["M0 122 C70 98 140 104 208 120 C276 134 336 108 400 114 V168 H0Z", p.near]]} />
        {flowerSpots.map((x, order) => (
          <Bloom key={x} x={x} order={order} open={order < openBlooms(progress)} paint={p} />
        ))}
      </>
    ),
  }),
};

function Sky({ paint, hour }: { paint: ScenePaint; hour: number }) {
  const night = paint.phase === "night";
  return (
    <>
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 10 100">
        <Defs>
          <LinearGradient id={"sky-" + paint.phase} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0.25" stopColor={paint.sky} />
            <Stop offset="1" stopColor={paint.horizon} />
          </LinearGradient>
        </Defs>
        <Rect width={10} height={100} fill={`url(#sky-${paint.phase})`} />
      </Svg>
      {night &&
        // Kept off the left side, where the words are.
        [[12, 5], [38, 7], [57, 14], [66, 33], [74, 9], [84, 24], [94, 40]].map(([x, y], i) => (
          <View
            key={x + "/" + hour}
            style={[styles.star, i % 3 === 0 && styles.bigStar, { left: `${x}%`, top: `${y}%`, backgroundColor: paint.soft }]}
          />
        ))}
    </>
  );
}

function Light({ paint, hour }: { paint: ScenePaint; hour: number }) {
  const scale = useContext(SceneScale);
  const size = 76 * scale;
  const { x, rise } = skyPosition(hour);
  const night = paint.phase === "night";
  return (
    // Kept to the right half: the left belongs to the title.
    // Low enough that the title above it is never drawn over the sun.
    <View
      style={[
        styles.light,
        { left: `${56 + 32 * x}%`, bottom: (56 + 40 * rise) * scale, marginLeft: -size / 2 },
      ]}
    >
      <Svg width={size} height={size} viewBox="0 0 76 76">
        <Circle cx={38} cy={38} r={37} fill={paint.halo} opacity={night ? 0.08 : 0.28} />
        {night ? (
          <Path d="M46 19 A21 21 0 1 0 57 46 A17 17 0 0 1 46 19Z" fill={paint.light} />
        ) : (
          <Circle cx={38} cy={38} r={21} fill={paint.light} />
        )}
      </Svg>
    </View>
  );
}

function Moving({
  scroll,
  arrive,
  rate,
  lift,
  children,
}: {
  scroll?: SharedValue<number>;
  arrive: SharedValue<number>;
  rate: number;
  lift: number;
  children: React.ReactNode;
}) {
  const scale = useContext(SceneScale);
  const style = useAnimatedStyle(() => ({
    transform: [
      {
        translateY:
          -rate * Math.max(0, scroll ? scroll.get() : 0) + lift * (1 - arrive.get()),
      },
    ],
  }));
  return <Animated.View style={[styles.plane, { height: landHeight * scale }, style]}>{children}</Animated.View>;
}

/** Where a tool's object stands: its middle as a share of the width, its foot, and its size. */
export type Pose = { at: number; bottom: number; size: number };
/** On a page it keeps to the right, clear of the title. */
const page: Pose = { at: 0.76, bottom: 32, size: 1 };
export const objectSize = [240, 150] as const;

/** Holds the object, and walks it from its tile to its place on the page. */
function Stand({
  pose,
  flight,
  children,
}: {
  pose: Pose;
  flight?: SharedValue<number>;
  children: React.ReactNode;
}) {
  const { width } = useWindowDimensions();
  const [w, h] = objectSize;
  const walk = useAnimatedStyle(() => {
    if (!flight) return {};
    const left = 1 - flight.get();
    return {
      transform: [
        { translateX: (pose.at - page.at) * width * left },
        { translateY: (page.bottom - pose.bottom) * left },
        { scale: 1 + (pose.size - 1) * left },
      ],
    };
  });
  const at = flight ? page : pose;
  return (
    <Animated.View
      style={[
        styles.stand,
        {
          left: `${at.at * 100}%`,
          bottom: at.bottom,
          width: w * at.size,
          height: h * at.size,
          marginLeft: (-w / 2) * at.size,
        },
        walk,
      ]}
    >
      {children}
    </Animated.View>
  );
}

/**
 * One landscape. With a `scroll` offset its planes separate as the page moves;
 * without one it is a still picture, for tiles and transitions.
 */
export const Landscape = React.memo(function Landscape({
  scene,
  scroll,
  progress = null,
  arrives = false,
  moving = false,
  scale = 1,
  pose = page,
  flight,
  field,
}: {
  scene: SceneName;
  scroll?: SharedValue<number>;
  /** What the scene measures: flowers open, a glass filled, steps walked. */
  progress?: number | null;
  /** Rise into place once, when the screen opens. */
  arrives?: boolean;
  /** Let water drift. Off for tiles and screens nobody is looking at. */
  moving?: boolean;
  /** Below 1 for thumbnails. */
  scale?: number;
  /** Where a tool's object stands. */
  pose?: Pose;
  /** From 0 at "pose" to 1 at its place on the page. */
  flight?: SharedValue<number>;
  /** The poster's colour, which gives way to the scene in flight. */
  field?: string;
}) {
  const { hour, ...paint } = useScenePaint();
  const quiet = useQuietMotion();
  const still = quiet || !arrives;
  const arrive = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    arrive.set(still ? 1 : withSpring(1, springs.arrive));
  }, [arrive, still]);
  const pull = useAnimatedStyle(() => {
    // Pulling past the top leans into the view instead of tearing it off.
    const over = scroll ? Math.max(0, -scroll.get()) : 0;
    return { transform: [{ scale: 1 + over / 320 }] };
  });
  const wash = useAnimatedStyle(() => ({ opacity: flight ? 1 - flight.get() : 0 }));
  const ground = useAnimatedStyle(() => ({ opacity: flight ? flight.get() : 1 }));
  const tool = isTool(scene) ? scene : null;
  const planes = isTool(scene)
    ? toolSettings[scene]({ paint, moving })
    : places[scene]({ paint, progress, moving });
  const offset = quiet ? undefined : scroll;
  return (
    <SceneScale.Provider value={scale}>
    <Animated.View
      pointerEvents="none"
      aria-hidden
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[StyleSheet.absoluteFill, styles.frame, { backgroundColor: paint.sky }, !quiet && scroll && pull]}
    >
      <Sky paint={paint} hour={hour} />
      {!tool && (
        <Moving scroll={offset} arrive={arrive} rate={parallax.sun} lift={54}>
          <Light paint={paint} hour={hour} />
        </Moving>
      )}
      <Moving scroll={offset} arrive={arrive} rate={parallax.far} lift={16}>
        {planes.far}
      </Moving>
      <Moving scroll={offset} arrive={arrive} rate={parallax.mid} lift={34}>
        {planes.mid}
      </Moving>
      {field && <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: field }, wash]} />}
      {tool && (
        <Moving scroll={offset} arrive={arrive} rate={parallax.object} lift={72}>
          <Stand pose={pose} flight={flight}>
            <ToolObject tool={tool} paint={paint} progress={progress} />
          </Stand>
        </Moving>
      )}
      <Animated.View style={[StyleSheet.absoluteFill, field ? ground : undefined]}>
        <Moving scroll={offset} arrive={arrive} rate={parallax.near} lift={58}>
        {planes.near}
      </Moving>
      </Animated.View>
    </Animated.View>
    </SceneScale.Provider>
  );
});

const styles = StyleSheet.create({
  frame: { overflow: "hidden", transformOrigin: "top" },
  plane: { position: "absolute", left: 0, right: 0, bottom: 0 },
  prop: { position: "absolute" },
  rooted: { transformOrigin: "bottom" },
  light: { position: "absolute" },
  stand: { position: "absolute", transformOrigin: "bottom" },
  star: { position: "absolute", width: 2, height: 2, borderRadius: 1, opacity: 0.8 },
  bigStar: { width: 3, height: 3, borderRadius: 1.5 },
});
