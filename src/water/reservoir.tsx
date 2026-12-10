import { useEffect, useId, useMemo, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Svg, {
  Circle,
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
import { useQuietMotion } from "../hub/motion";
import { useColors } from "../hub/theme";
import { reservoirColors } from "./reservoir-colors";
import { volume, type Unit } from "./hydration";

const vessel =
  "M42 25 H72 V36 Q72 40 81 45 Q90 50 90 64 V147 Q90 157 80 157 H34 Q24 157 24 147 V64 Q24 50 33 45 Q42 40 42 36 Z";

export function Reservoir({
  ml,
  goal,
  unit,
  date,
}: {
  ml: number;
  goal: number | null;
  unit: Unit;
  date: string;
}) {
  const { accentFill, dark } = useColors();
  const paint = useMemo(() => reservoirColors(accentFill, dark), [accentFill, dark]);
  const quiet = useQuietMotion();
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const previous = useRef(ml);
  const [frame, setFrame] = useState({
    amount: ml,
    phase: 1,
    celebrate: false,
  });
  useEffect(() => {
    const start = previous.current;
    if (quiet || start === ml) {
      previous.current = ml;
      setFrame({ amount: ml, phase: 1, celebrate: false });
      return;
    }
    const celebrate = goal !== null && start < goal && ml >= goal;
    const began = Date.now();
    const timer = setInterval(() => {
      const phase = Math.min(1, (Date.now() - began) / 850);
      const amount = Math.round(
        start + (ml - start) * (1 - Math.pow(1 - phase, 3)),
      );
      previous.current = amount;
      setFrame({ amount, phase, celebrate });
      if (phase === 1) clearInterval(timer);
    }, 32);
    return () => clearInterval(timer);
  }, [ml, goal, quiet]);
  const percent = goal ? Math.round((100 * frame.amount) / goal) : null;
  // Without a personal goal the bottle is a graduated volume gauge.
  const capacity = goal ?? Math.max(1000, Math.ceil(ml / 1000) * 1000);
  const level = 157 - 127 * Math.min(1, frame.amount / capacity);
  const wave = 2 + Math.sin(frame.phase * Math.PI * 6) * (1 - frame.phase) * 9;
  return (
    <View style={[styles.card, { backgroundColor: paint.deep }]}>
      <View style={styles.copy}>
        <Text style={[styles.kicker, { color: paint.light }]}>Daily hydration</Text>
        <Text style={[styles.date, { color: paint.light }]}>{date}</Text>
        <Text style={[styles.total, { color: paint.text }]}>
          {volume(frame.amount, unit)} <Text style={styles.unit}>{unit}</Text>
        </Text>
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
            {frame.amount > 0 ? (
              <Path
                d={`M19 ${level} Q38 ${level - wave * 2} 57 ${level} T95 ${level} V165 H19 Z`}
                fill={"url(#" + id + "liquid)"}
              />
            ) : null}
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
          <Rect x="40" y="17" width="34" height="9" rx="3" fill={paint.liquid} />
          {frame.phase < 1 && !quiet && (
            <G opacity={1 - frame.phase}>
              <Path
                d="M0 -6 Q-6 1 -4 4 Q0 9 4 4 Q6 1 0 -6Z"
                transform={`translate(57 ${35 + frame.phase * (level - 35)})`}
                fill={paint.light}
              />
              <Ellipse
                cx={57}
                cy={level}
                rx={3 + 22 * frame.phase}
                ry={2 + 3 * frame.phase}
                fill="none"
                stroke={paint.light}
                strokeWidth={1.3}
              />
              {frame.celebrate &&
                [0, 1, 2, 3, 4, 5].map((i) => (
                  <Circle
                    key={i}
                    cx={14 + i * 17}
                    cy={50 + 12 * (i % 2) - frame.phase * 45}
                    r={2 + (i % 2)}
                    fill={paint.light}
                  />
                ))}
            </G>
          )}
        </Svg>
        <Text style={[styles.percent, { color: paint.light }]}>
          {percent === null
            ? volume(capacity, "L") + " L scale"
            : percent + "%"}
        </Text>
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
  kicker: typography.eyebrow,
  date: { fontSize: 13 },
  total: {
    ...typography.metric,
    fontSize: 42,
    lineHeight: 46,
    letterSpacing: -1.8,
    marginTop: 14,
  },
  unit: { ...typography.metric, fontSize: 20, letterSpacing: 0 },
  detail: { ...typography.caption, fontSize: 15 },
  status: { ...typography.label, marginTop: 14, letterSpacing: 0.1 },
  instrument: { alignItems: "center" },
  percent: { ...typography.numeric, fontSize: 17, fontFamily: fonts.bold },
});
