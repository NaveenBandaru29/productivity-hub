import React, { useEffect } from "react";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { motion } from "../hub/design";
import { Icon } from "../hub/icons";
import { Touch, useQuietMotion } from "../hub/motion";
import { run, useColors } from "../hub/ui";

/** The completion control: an empty ring that fills and settles on completion. */
export function TaskCheck({
  checked,
  label,
  onPress,
}: {
  checked: boolean;
  label: string;
  onPress: () => unknown;
}) {
  const c = useColors();
  const quiet = useQuietMotion();
  const scale = useSharedValue(checked ? 1 : 0.86);
  useEffect(() => {
    scale.value = quiet
      ? checked
        ? 1
        : 0.86
      : withSpring(checked ? 1 : 0.86, motion.spring);
  }, [checked, quiet, scale]);
  const animated = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));
  return (
    <Touch
      feedback
      accessibilityRole="checkbox"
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
            width: 23,
            height: 23,
            borderRadius: 12,
            borderWidth: 1.5,
            borderColor: checked ? c.accent : c.muted,
            backgroundColor: checked ? c.accentFill : c.surface,
            alignItems: "center",
            justifyContent: "center",
          },
          animated,
        ]}
      >
        {checked && <Icon name="check" size={17} color={c.onAccent} />}
      </Animated.View>
    </Touch>
  );
}
