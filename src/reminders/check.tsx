import { useEffect, useRef } from "react";
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { SymbolIcon } from "../hub/symbols";
import { StateIcon, Touch, colorTransition, useQuietMotion } from "../hub/motion";
import { run, useColors } from "../hub/ui";

const settle = Easing.bezier(0.23, 1, 0.32, 1);
const popUp = { duration: 90, easing: settle, reduceMotion: ReduceMotion.System };
const popDown = { duration: 180, easing: settle, reduceMotion: ReduceMotion.System };

/** The completion control: an empty ring that fills and settles on completion. */
export function TaskCheck({
  checked,
  compact = false,
  label,
  onPress,
}: {
  checked: boolean;
  compact?: boolean;
  label: string;
  onPress: () => unknown;
}) {
  const c = useColors();
  const quiet = useQuietMotion();
  const scale = useSharedValue(1);
  const previous = useRef(checked);
  useEffect(() => {
    // A small overshoot only when a task is completed, never on first render or when unchecked.
    if (checked && !previous.current && !quiet)
      scale.set(withSequence(withTiming(1.14, popUp), withTiming(1, popDown)));
    previous.current = checked;
  }, [checked, quiet, scale]);
  const pop = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return (
    <Touch
      feedback
      accessibilityRole="checkbox"
      tooltip={checked ? "Mark incomplete" : "Mark complete"}
      accessibilityLabel={label}
      accessibilityState={{ checked }}
      onPress={() => run(onPress)}
      style={{
        width: 44,
        minHeight: 56,
        justifyContent: "center",
        alignItems: "center",
      }}
    >
      <Animated.View
        style={[
          {
            width: compact ? 20 : 23,
            height: compact ? 20 : 23,
            borderRadius: 12,
            borderWidth: compact ? 2 : 1.5,
            borderColor: checked ? c.selected : c.outline,
            backgroundColor: checked ? c.selected : c.surface,
            alignItems: "center",
            justifyContent: "center",
          },
          !quiet && colorTransition,
          pop,
        ]}
      >
        <StateIcon active={checked}>
          <SymbolIcon
            name="check"
            size={compact ? 14 : 17}
            color={c.onSelected}
          />
        </StateIcon>
      </Animated.View>
    </Touch>
  );
}
