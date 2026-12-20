import { useEffect, useId } from "react";
import { Text, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import Svg, {
  ClipPath,
  Defs,
  Ellipse,
  LinearGradient,
  Path,
  Rect,
  Stop,
} from "react-native-svg";
import { fonts } from "../hub/design";
import { useQuietMotion } from "../hub/motion";
import { useColors } from "../hub/theme";

const glass =
  "M30 16 H130 C130 64 103 68 84 88 Q82 90 84 92 C103 112 130 116 130 164 H30 C30 116 57 112 76 92 Q78 90 76 88 C57 68 30 64 30 16Z";

// Only the grains loop. The glass always reflects the persisted timer,
// including after a pause or a long time in the background.
function FallingSand({ height, color }: { height: number; color: string }) {
  const offset = useSharedValue(0);
  useEffect(() => {
    offset.set(
      withRepeat(withTiming(15, { duration: 210, easing: Easing.linear }), -1),
    );
    return () => cancelAnimation(offset);
  }, [offset]);
  const movement = useAnimatedStyle(() => ({
    transform: [{ translateY: offset.get() }],
  }));
  return (
    <View
      aria-hidden
      style={{
        position: "absolute",
        top: 88,
        left: 78,
        width: 4,
        height,
        overflow: "hidden",
      }}
    >
      <Animated.View style={[{ top: -15 }, movement]}>
        {Array.from({ length: 7 }, (_, i) => (
          <View key={i} style={{ height: 15 }}>
            <View
              style={{
                width: 3,
                height: 6,
                backgroundColor: color,
                borderRadius: 2,
              }}
            />
            <View
              style={{
                top: 3,
                left: 2,
                width: 2,
                height: 3,
                backgroundColor: color,
                borderRadius: 1,
              }}
            />
          </View>
        ))}
      </Animated.View>
    </View>
  );
}
export function Hourglass({
  value,
  running,
  label,
  accessibilityLabel,
}: {
  value: number;
  running: boolean;
  label: string;
  accessibilityLabel: string;
}) {
  const c = useColors();
  const quiet = useQuietMotion();
  const id = "sand" + useId().replace(/[^a-z0-9]/gi, "");
  const elapsed = Math.max(0, Math.min(1, value));
  // The waist is narrower, so equal amounts change the level faster there.
  const level = 90 - 59 * Math.sqrt(1 - elapsed);
  const peak = 164 - 54 * Math.pow(elapsed, 0.72);
  const edge = peak + Math.min(19, (164 - peak) * 0.8);
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(elapsed * 100)}
      style={{ alignItems: "center", gap: 4 }}
    >
      <View aria-hidden style={{ width: 160, height: 180 }}>
        <Svg width={160} height={180} viewBox="0 0 160 180">
          <Defs>
            <ClipPath id={id}>
              <Path d={glass} />
            </ClipPath>
            <LinearGradient id={id + "Fill"} x1="0%" x2="100%" y1="0%" y2="30%">
              <Stop offset="0%" stopColor={c.accent} stopOpacity={0.63} />
              <Stop offset="100%" stopColor={c.accent} />
            </LinearGradient>
          </Defs>
          <Ellipse cx={80} cy={172} rx={68} ry={6} fill={c.fg} opacity={0.07} />
          <Path
            d={glass}
            fill={c.wash}
            stroke={c.accent}
            strokeOpacity={0.35}
            strokeWidth={3}
          />
          {elapsed < 1 && (
            <Path
              clipPath={"url(#" + id + ")"}
              fill={"url(#" + id + "Fill)"}
              d={
                "M25 " +
                level +
                " q55 " +
                Math.min(7, (90 - level) * 0.4) +
                " 110 0 V90 H25Z"
              }
            />
          )}
          {elapsed > 0 && (
            <Path
              clipPath={"url(#" + id + ")"}
              fill={"url(#" + id + "Fill)"}
              d={
                "M25 " +
                edge +
                " C55 " +
                edge +
                " 68 " +
                peak +
                " 80 " +
                peak +
                " S105 " +
                edge +
                " 135 " +
                edge +
                " V165 H25Z"
              }
            />
          )}
          <Path
            d="M40 25 Q41 45 51 54 M40 153 Q41 135 51 126"
            stroke="white"
            strokeWidth={5}
            strokeLinecap="round"
            opacity={c.dark ? 0.28 : 0.62}
            fill="none"
          />
          {[6, 162].map((y) => (
            <Rect
              key={y}
              x={20}
              y={y}
              width={120}
              height={12}
              rx={6}
              fill={c.fg}
            />
          ))}
        </Svg>
        {running && !quiet && elapsed < 1 && (
          <FallingSand height={peak - 88} color={c.accent} />
        )}
      </View>
      <Text
        aria-hidden
        style={{
          fontFamily: fonts.bold,
          fontSize: 32,
          fontVariant: ["tabular-nums"],
          color: c.fg,
        }}
      >
        {label}
      </Text>
    </View>
  );
}
