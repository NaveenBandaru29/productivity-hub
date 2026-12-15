import { useEffect, useId, useMemo, useRef } from "react";
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  useDerivedValue,
  withTiming,
} from "react-native-reanimated";
import { StyleSheet, Text, View } from "react-native";
import Svg, {
  Ellipse,
  ClipPath,
  Defs,
  G,
  LinearGradient,
  Path,
  Rect,
  Stop,
} from "react-native-svg";
import { fonts, layout, spacing, typography } from "../hub/design";
import { WaterAction } from "./water-ui";
import { slideTiming, useQuietMotion } from "../hub/motion";
import { useColors } from "../hub/theme";
import { reservoirColors } from "./reservoir-colors";
import { volume, type Unit } from "./hydration";

const Liquid = Animated.createAnimatedComponent(Path);
const Ripple = Animated.createAnimatedComponent(Ellipse);

const vessel =
  "M42 25 H72 V36 Q72 40 81 45 Q90 50 90 64 V147 Q90 157 80 157 H34 Q24 157 24 147 V64 Q24 50 33 45 Q42 40 42 36 Z";

export function Reservoir({
  ml,
  goal,
  unit,
  date,
  onEdit,
}: {
  ml: number;
  goal: number | null;
  unit: Unit;
  date: string;
  onEdit: () => void;
}) {
  const { accentFill, dark, elevated } = useColors();
  const paint = useMemo(
    () => reservoirColors(accentFill, dark),
    [accentFill, dark],
  );
  const quiet = useQuietMotion();
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const capacity = goal ?? Math.max(1000, Math.ceil(ml / 1000) * 1000);
  const percent = goal ? Math.round((100 * ml) / goal) : null;
  const previous = useRef(ml);
  const amount = useSharedValue(ml);
  const splash = useSharedValue(1);
  const celebrate = useSharedValue(false);
  useEffect(() => {
    const start = previous.current;
    previous.current = ml;
    amount.set(quiet ? ml : withTiming(ml, slideTiming));
    if (quiet || start >= ml) {
      splash.set(1);
      return;
    }
    celebrate.set(goal !== null && start < goal && ml >= goal);
    splash.set(0);
    splash.set(withTiming(1, { duration: 290, easing: Easing.linear }));
  }, [amount, celebrate, goal, ml, quiet, splash]);

  // The SVG and number emphasis run on the UI thread. The total itself
  // stays exact, even when another drink is logged before the wave settles.
  const level = useDerivedValue(
    () => 157 - 127 * Math.min(1, amount.get() / capacity),
  );
  const water = useAnimatedProps(() => {
    const y = level.get();
    const t = splash.get();
    const wave = 2 + Math.sin(t * Math.PI * 3) * (1 - t) * 7;
    return {
      d: `M19 ${y} Q38 ${y - wave * 2} 57 ${y} T95 ${y} V165 H19 Z`,
      opacity: amount.get() > 0 ? 1 : 0,
    };
  });
  const drop = useAnimatedProps(() => {
    const t = Math.min(1, splash.get() * 2);
    const y = 35 + t * t * (level.get() - 35);
    return {
      d: `M57 ${y - 6} q-6 7 -4 10 q4 5 8 0 q2 -3 -4 -10Z`,
      opacity: 1 - t * t,
    };
  });
  const ripple = useAnimatedProps(() => {
    const t = Math.max(0, splash.get() * 2 - 1);
    return {
      cy: level.get(),
      rx: 3 + 22 * t,
      ry: 2 + 3 * t,
      opacity: t === 0 ? 0 : 1 - t,
    };
  });
  const particles = useAnimatedProps(() => {
    const t = splash.get();
    if (!celebrate.get() || t >= 1) return { opacity: 0, d: "M0 0" };
    return {
      opacity: 1 - t,
      d: [0, 1, 2, 3, 4, 5]
        .map((i) => {
          const r = 2 + (i % 2);
          return `M${14 + i * 17} ${50 + 12 * (i % 2) - t * 40} a${r} ${r} 0 1 0 ${r * 2} 0 a${r} ${r} 0 1 0 -${r * 2} 0Z`;
        })
        .join(" "),
    };
  });
  const emphasis = useAnimatedStyle(() => ({
    transform: [{ translateY: -2 * Math.sin(splash.get() * Math.PI) }],
  }));
  return (
    <View
      style={[styles.card, { backgroundColor: dark ? elevated : "#2B313A" }]}
    >
      <View style={styles.copy}>
        <Text style={[styles.kicker, { color: paint.light }]}>
          Daily hydration
        </Text>
        <Text style={[styles.date, { color: paint.light }]}>{date}</Text>
        <Animated.Text
          adjustsFontSizeToFit
          numberOfLines={1}
          style={[styles.total, { color: paint.text }, emphasis]}
        >
          {volume(ml, unit)} <Text style={styles.unit}>{unit}</Text>
        </Animated.Text>
        <Text style={[styles.detail, { color: paint.light }]}>
          {goal
            ? "of " + volume(goal, unit) + " " + unit + " goal"
            : "Logged today"}
        </Text>
        {goal !== null && (
          <Text style={[styles.status, { color: paint.light }]}>
            {ml >= goal
              ? "Daily goal reached"
              : volume(goal - ml, unit) + " " + unit + " to go"}
          </Text>
        )}
        <WaterAction
          inverse
          icon="edit"
          title={goal === null ? "Set daily goal" : "Edit daily goal"}
          onPress={onEdit}
        />
      </View>
      <View style={styles.instrument}>
        <Svg width={100} height={150} viewBox="0 0 114 170" aria-hidden>
          <Defs>
            <ClipPath id={id + "clip"}>
              <Path d={vessel} />
            </ClipPath>
            <LinearGradient id={id + "liquid"} x2="0" y2="1">
              <Stop stopColor={paint.light} />
              <Stop offset="1" stopColor={paint.liquid} />
            </LinearGradient>
          </Defs>
          <Path d={vessel} fill={paint.light} fillOpacity={0.12} />
          <G clipPath={"url(#" + id + "clip)"}>
            <Liquid animatedProps={water} fill={"url(#" + id + "liquid)"} />
            <Path
              d="M32 63 V138"
              stroke="white"
              strokeOpacity={0.4}
              strokeWidth={3}
              strokeLinecap="round"
            />
            {[0, 1, 2, 3, 4].map((i) => (
              <Path
                key={i}
                d={`M80 ${70 + i * 16} h${i % 2 ? 4 : 7}`}
                stroke={paint.light}
                strokeWidth={1.6}
              />
            ))}
          </G>
          <Path d={vessel} stroke={paint.light} strokeWidth={2} fill="none" />
          <Rect
            x="40"
            y="17"
            width="34"
            height="9"
            rx="3"
            fill={paint.liquid}
          />
          <Liquid animatedProps={drop} fill={paint.light} />
          <Ripple
            cx={57}
            animatedProps={ripple}
            fill="none"
            stroke={paint.light}
            strokeWidth={1.3}
          />
          <Liquid animatedProps={particles} fill={paint.light} />
        </Svg>
        <Animated.Text
          style={[styles.percent, { color: paint.light }, emphasis]}
        >
          {percent === null
            ? volume(capacity, "L") + " L scale"
            : percent + "%"}
        </Animated.Text>
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  card: {
    borderRadius: layout.radius,
    overflow: "hidden",
    padding: spacing.lg,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
    minHeight: 196,
  },
  copy: { flex: 1, minWidth: 0, gap: 3 },
  kicker: typography.caption,
  date: typography.numeric,
  total: { ...typography.display, marginTop: spacing.sm },
  unit: typography.subheading,
  detail: typography.caption,
  status: { ...typography.label, marginVertical: spacing.xs },
  instrument: { alignItems: "center" },
  percent: { ...typography.numeric, fontFamily: fonts.monoStrong },
});
