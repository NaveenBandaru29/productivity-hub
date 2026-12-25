import { useEffect } from "react";
import {
  I18nManager,
  Platform,
  StyleSheet,
  type KeyDownEvent,
} from "react-native";
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import {
  selectionFeedback,
  slideTiming,
  Touch,
  useQuietMotion,
} from "./motion";
import { contrast } from "./accent";
import { motion } from "./design";
import { useColors } from "./theme";

const trackWidth = 48;
const trackHeight = 28;
const inset = 4;
const thumbSize = trackHeight - 2 * inset;
const thumbTravel = (I18nManager.isRTL ? -1 : 1) * (trackWidth - trackHeight);

export function ToggleSwitch({
  label,
  value,
  onValueChange,
}: {
  label: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
}) {
  const { accent, outline, dark, onPrimary } = useColors();
  const quiet = useQuietMotion();
  const target = value ? 1 : 0;
  const progress = useSharedValue(target);

  useEffect(() => {
    progress.set(
      quiet
        ? target
        : withTiming(target, { ...slideTiming, duration: motion.fast }),
    );
  }, [progress, quiet, target]);

  const track = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(progress.get(), [0, 1], [outline, accent]),
  }));
  const thumbInk = dark
    ? contrast(onPrimary, accent) >= 3
      ? onPrimary
      : "#000000"
    : "#FFFFFF";
  const thumb = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(
      progress.get(),
      [0, 1],
      ["#FFFFFF", thumbInk],
    ),
    transform: [{ translateX: progress.get() * thumbTravel }],
  }));
  function handleKeyDown(event: KeyDownEvent) {
    if (event.nativeEvent.key !== " ") return;
    event.preventDefault();
    if (event.nativeEvent.repeat) return;
    if (!quiet) selectionFeedback();
    onValueChange(!value);
  }

  return (
    <Touch
      onKeyDown={Platform.OS === "web" ? handleKeyDown : undefined}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      feedback
      onPress={() => onValueChange(!value)}
      style={styles.control}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          styles.track,
          quiet ? { backgroundColor: value ? accent : outline } : track,
        ]}
      >
        <Animated.View
          style={[
            styles.thumb,
            quiet
              ? {
                  backgroundColor: value ? thumbInk : "#FFFFFF",
                  transform: [{ translateX: target * thumbTravel }],
                }
              : thumb,
          ]}
        />
      </Animated.View>
    </Touch>
  );
}

const styles = StyleSheet.create({
  control: {
    minHeight: 44,
    minWidth: trackWidth,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: trackHeight / 2,
  },
  track: {
    width: trackWidth,
    height: trackHeight,
    borderRadius: trackHeight / 2,
  },
  thumb: {
    position: "absolute",
    start: inset,
    top: inset,
    width: thumbSize,
    height: thumbSize,
    borderRadius: thumbSize / 2,
    backgroundColor: "#FFFFFF",
    boxShadow: "0px 2px 4px rgba(0, 0, 0, 0.24)",
  },
});
