import React, { useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import Svg, { Circle, Ellipse, G, Path, Rect } from "react-native-svg";
import { mixColor } from "./accent";
import type { IconName } from "./icons";
import { bouncy, useQuietMotion } from "./motion";
import { useColors } from "./theme";

/** Four tones of the chosen accent, so every drawing belongs to the theme. */
function useInks() {
  const c = useColors();
  const tone = (amount: number) => mixColor(c.surface, c.accent, amount);
  return {
    paper: c.surface,
    haze: tone(c.dark ? 0.14 : 0.1),
    soft: tone(c.dark ? 0.28 : 0.24),
    mid: tone(0.5),
    ink: c.accent,
  };
}
type Inks = ReturnType<typeof useInks>;

/** Marks the drawing as decoration: the words beside it carry the meaning. */
function Decor({ children, style }: React.ComponentProps<typeof View>) {
  return (
    <View
      pointerEvents="none"
      aria-hidden
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={style}
    >
      {children}
    </View>
  );
}

function Leaf({ x, y, turn, fill }: { x: number; y: number; turn: number; fill: string }) {
  return (
    <Path
      d="M0 0 C-7 -7 -7 -17 0 -25 C7 -17 7 -7 0 0Z"
      fill={fill}
      transform={`translate(${x} ${y}) rotate(${turn})`}
    />
  );
}

const lines = (ink: string, rows: [number, number, number][]) =>
  rows.map(([x, y, w]) => (
    <Path key={y} d={`M${x} ${y} h${w}`} stroke={ink} strokeWidth={4} strokeLinecap="round" />
  ));

// Each scene is drawn on the same 160 by 112 ground, one object to a scene.
const scenes = {
  calendar: (i: Inks) => (
    <G>
      <Rect x={46} y={24} width={68} height={64} rx={12} fill={i.paper} stroke={i.mid} strokeWidth={2.5} />
      <Path d="M46 42 V36 a12 12 0 0 1 12 -12 h44 a12 12 0 0 1 12 12 v6Z" fill={i.ink} />
      <Path d="M62 18 v11 M98 18 v11" stroke={i.mid} strokeWidth={5} strokeLinecap="round" />
      {[0, 1, 2, 3, 4, 5].map((n) => (
        <Circle key={n} cx={62 + (n % 3) * 18} cy={56 + Math.floor(n / 3) * 17} r={5} fill={n === 4 ? i.ink : i.soft} />
      ))}
    </G>
  ),
  check: (i: Inks) => (
    <G>
      <Rect x={50} y={18} width={60} height={72} rx={11} fill={i.paper} stroke={i.mid} strokeWidth={2.5} />
      <Rect x={67} y={12} width={26} height={13} rx={6} fill={i.ink} />
      {[40, 57, 74].map((y, n) => (
        <G key={y}>
          <Circle cx={64} cy={y} r={6} fill={n < 2 ? i.ink : i.soft} />
          {n < 2 && (
            <Path d={`M61 ${y} l2.3 2.4 l4 -4.6`} stroke={i.paper} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          )}
        </G>
      ))}
      {lines(i.soft, [[77, 40, 21], [77, 57, 15], [77, 74, 19]])}
    </G>
  ),
  note: (i: Inks) => (
    <G>
      <Rect x={44} y={22} width={58} height={68} rx={9} fill={i.soft} transform="rotate(-8 73 56)" />
      <Rect x={50} y={20} width={58} height={68} rx={9} fill={i.paper} stroke={i.mid} strokeWidth={2.5} />
      {lines(i.soft, [[61, 38, 34], [61, 51, 26], [61, 64, 30]])}
      <G transform="translate(114 46) rotate(32)">
        <Rect x={-5} y={-28} width={10} height={42} rx={3} fill={i.ink} />
        <Path d="M-5 14 h10 l-5 11Z" fill={i.mid} />
      </G>
    </G>
  ),
  wallet: (i: Inks) => (
    <G>
      <Circle cx={64} cy={32} r={13} fill={i.mid} />
      <Circle cx={64} cy={32} r={7} fill={i.soft} />
      <Circle cx={90} cy={26} r={10} fill={i.ink} />
      <Rect x={42} y={40} width={76} height={50} rx={13} fill={i.paper} stroke={i.mid} strokeWidth={2.5} />
      <Path d="M42 55 V53 a13 13 0 0 1 13 -13 h50 a13 13 0 0 1 13 13 v2Z" fill={i.soft} />
      <Rect x={94} y={58} width={28} height={17} rx={8.5} fill={i.ink} />
      <Circle cx={103} cy={66.5} r={3.2} fill={i.paper} />
    </G>
  ),
  steps: (i: Inks) => (
    <G>
      <Path d="M34 90 C48 56 62 48 78 60 C90 40 104 38 126 90Z" fill={i.soft} />
      <Path d="M72 90 C90 82 62 76 80 68 C92 62 84 58 92 50" stroke={i.paper} strokeWidth={5} strokeLinecap="round" fill="none" />
      <Path d="M96 52 V20" stroke={i.mid} strokeWidth={3.5} strokeLinecap="round" />
      <Path d="M97 21 C106 16 112 27 122 21 V37 C112 43 106 32 97 37Z" fill={i.ink} />
    </G>
  ),
  insights: (i: Inks) => (
    <G>
      <Path d="M40 90 h80" stroke={i.mid} strokeWidth={3} strokeLinecap="round" />
      <Rect x={48} y={64} width={14} height={26} rx={5} fill={i.soft} />
      <Rect x={73} y={50} width={14} height={40} rx={5} fill={i.mid} />
      <Rect x={98} y={36} width={14} height={54} rx={5} fill={i.ink} />
      <Leaf x={105} y={36} turn={-38} fill={i.mid} />
      <Leaf x={105} y={36} turn={34} fill={i.ink} />
    </G>
  ),
  search: (i: Inks) => (
    <G>
      <Rect x={48} y={22} width={48} height={62} rx={9} fill={i.paper} stroke={i.mid} strokeWidth={2.5} />
      {lines(i.soft, [[58, 38, 26], [58, 50, 18]])}
      <Path d="M103 77 l13 13" stroke={i.ink} strokeWidth={8} strokeLinecap="round" />
      <Circle cx={91} cy={65} r={17} fill={i.haze} stroke={i.ink} strokeWidth={5} />
    </G>
  ),
} as const;
export type Scene = keyof typeof scenes;

const sceneByIcon: Partial<Record<IconName, Scene>> = {
  calendar: "calendar",
  bell: "calendar",
  check: "check",
  note: "note",
  wallet: "wallet",
  steps: "steps",
  insights: "insights",
  search: "search",
};
export const sceneFor = (icon: IconName) => sceneByIcon[icon];

/** An empty screen's drawing. It settles in once, then stays still. */
export function SceneArt({ scene, width = 160 }: { scene: Scene; width?: number }) {
  const inks = useInks();
  const quiet = useQuietMotion();
  const grow = useSharedValue(quiet ? 1 : 0);
  useEffect(() => {
    grow.set(quiet ? 1 : withSpring(1, bouncy));
  }, [grow, quiet]);
  const style = useAnimatedStyle(() => ({
    transform: [{ scale: 0.86 + 0.14 * grow.get() }],
  }));
  return (
    <Decor>
      <Animated.View style={style}>
        <Svg width={width} height={width * 0.7} viewBox="0 0 160 112">
          <Path d="M22 62 C14 32 44 8 78 12 C112 4 148 26 142 60 C140 88 112 98 80 96 C48 100 28 88 22 62Z" fill={inks.haze} />
          <Ellipse cx={80} cy={96} rx={52} ry={5} fill={inks.soft} />
          {scenes[scene](inks)}
          <Circle cx={30} cy={34} r={3.5} fill={inks.mid} />
          <Circle cx={134} cy={82} r={3} fill={inks.mid} />
          <Path d="M31 62 v10 M26 67 h10" stroke={inks.ink} strokeWidth={2.5} strokeLinecap="round" />
        </Svg>
      </Animated.View>
    </Decor>
  );
}

/** Seed, sprout, leaves, bud and bloom, by days in a row. */
export function plantStage(days: number) {
  return days >= 7 ? 4 : days >= 4 ? 3 : days >= 2 ? 2 : days >= 1 ? 1 : 0;
}

/** A streak drawn as something that grows. Missing a day never shows it wilting. */
export function StreakPlant({ days, size = 44 }: { days: number; size?: number }) {
  const inks = useInks();
  const quiet = useQuietMotion();
  const stage = plantStage(days);
  const grow = useSharedValue(1);
  const previous = useRef(stage);
  useEffect(() => {
    if (stage > previous.current && !quiet) {
      grow.set(0.6);
      grow.set(withSpring(1, bouncy));
    }
    previous.current = stage;
  }, [grow, quiet, stage]);
  const style = useAnimatedStyle(() => ({
    transformOrigin: "bottom",
    transform: [{ scale: grow.get() }],
  }));
  const top = [0, 40, 30, 22, 20][stage];
  return (
    <Decor>
      <Animated.View style={style}>
        <Svg width={size} height={size} viewBox="0 0 64 64">
          {stage === 0 && <Ellipse cx={32} cy={43} rx={5} ry={6.5} fill={inks.mid} />}
          {stage > 0 && (
            <Path d={`M32 48 V${top}`} stroke={inks.mid} strokeWidth={3} strokeLinecap="round" />
          )}
          {stage === 1 && (
            <G transform="translate(32 41) scale(0.62)">
              <Leaf x={0} y={0} turn={-48} fill={inks.ink} />
              <Leaf x={0} y={0} turn={48} fill={inks.mid} />
            </G>
          )}
          {stage > 1 && (
            <G transform="translate(32 42) scale(0.66)">
              <Leaf x={0} y={0} turn={-62} fill={inks.ink} />
              <Leaf x={0} y={-8} turn={58} fill={inks.mid} />
            </G>
          )}
          {stage === 2 && <Leaf x={32} y={34} turn={0} fill={inks.ink} />}
          {stage === 3 && <Path d="M32 28 C22 24 25 12 32 8 C39 12 42 24 32 28Z" fill={inks.ink} />}
          {stage === 4 && (
            <G transform="translate(32 19)">
              {[0, 60, 120, 180, 240, 300].map((turn) => (
                <Ellipse key={turn} cx={0} cy={-8} rx={5} ry={7.5} fill={inks.ink} transform={`rotate(${turn})`} />
              ))}
              <Circle r={4.6} fill={inks.paper} />
            </G>
          )}
          <Path d="M18 47 h28 l-3.5 13 a3 3 0 0 1 -3 2 h-15 a3 3 0 0 1 -3 -2Z" fill={inks.soft} />
          <Rect x={16} y={45} width={32} height={6} rx={3} fill={inks.mid} />
        </Svg>
      </Animated.View>
    </Decor>
  );
}

const pieces = Array.from({ length: 16 }, (_, i) => {
  const angle = (i / 16) * 2 * Math.PI + (i % 3) * 0.16;
  const reach = 62 + ((i * 37) % 48);
  return {
    x: Math.cos(angle) * reach,
    y: Math.sin(angle) * reach * 0.8 - 26,
    turn: ((i * 83) % 300) - 150,
    round: i % 3 === 0,
  };
});

function Piece({ index, flight, color }: { index: number; flight: SharedValue<number>; color: string }) {
  const { x, y, turn, round } = pieces[index];
  const style = useAnimatedStyle(() => {
    const t = flight.get();
    const out = 1 - (1 - t) ** 3;
    return {
      opacity: t < 0.6 ? 1 : (1 - t) / 0.4,
      transform: [
        { translateX: x * out },
        // Thrown up and out, then pulled down.
        { translateY: y * out + 58 * t * t },
        { rotate: turn * out + "deg" },
        { scale: 0.4 + 0.6 * Math.min(1, t * 6) },
      ],
    };
  });
  return (
    <Animated.View
      style={[styles.piece, { backgroundColor: color }, round && styles.round, style]}
    />
  );
}

/**
 * Petals thrown once, at the moment a goal is met on screen. Opening a page
 * where the goal was already met stays calm, and so does reduced motion.
 */
export function GoalBurst({ reached }: { reached: boolean }) {
  const quiet = useQuietMotion();
  const previous = useRef(reached);
  const [flying, setFlying] = useState(0);
  useEffect(() => {
    if (reached && !previous.current && !quiet) setFlying((n) => n + 1);
    previous.current = reached;
  }, [quiet, reached]);
  if (!flying || quiet) return null;
  return <Burst key={flying} onDone={() => setFlying(0)} />;
}

function Burst({ onDone }: { onDone: () => void }) {
  const inks = useInks();
  const flight = useSharedValue(0);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    const finish = () => done.current();
    flight.set(
      withTiming(
        1,
        { duration: 1100, easing: Easing.linear, reduceMotion: ReduceMotion.System },
        (finished) => {
          if (finished) scheduleOnRN(finish);
        },
      ),
    );
  }, [flight]);
  return (
    <Decor style={styles.burst}>
      {pieces.map((_, i) => (
        <Piece key={i} index={i} flight={flight} color={[inks.ink, inks.mid, inks.soft][i % 3]} />
      ))}
    </Decor>
  );
}

const styles = StyleSheet.create({
  burst: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 2,
  },
  piece: { position: "absolute", width: 8, height: 12, borderRadius: 3 },
  round: { height: 8, borderRadius: 4 },
});
