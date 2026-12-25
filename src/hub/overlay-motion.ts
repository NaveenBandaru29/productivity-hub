import { useEffect, useRef } from "react";
import type { LayoutChangeEvent } from "react-native";
import {
  Easing,
  ReduceMotion,
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { motion } from "./design";
import { smooth, useQuietMotion } from "./motion";

// A single transition owns the scrim, panel and dismissal. While closing,
// further backdrop presses cannot settle a second action or the next dialog.
export function useOverlayMotion(key: unknown, sheet: boolean, animate = true) {
  const quiet = useQuietMotion() || !animate;
  const progress = useSharedValue(quiet ? 1 : 0);
  // A sheet travels its own height, so it rises from the edge of the screen.
  const travel = useSharedValue(420);
  const onLayout = (event: LayoutChangeEvent) => {
    travel.set(event.nativeEvent.layout.height);
  };
  const closing = useRef(false);
  useEffect(() => {
    closing.current = false;
    progress.set(0);
  }, [key, progress]);
  useEffect(() => {
    if (!key || closing.current) return;
    progress.set(
      quiet
        ? 1
        : withSpring(1, smooth),
    );
  }, [key, progress, quiet]);
  const backdrop = useAnimatedStyle(() => ({ opacity: progress.get() }));
  const panel = useAnimatedStyle(() => {
    const t = progress.get();
    return {
      opacity: sheet ? 1 : t,
      transform: [
        { translateY: (1 - t) * (sheet ? travel.get() : 8) },
        { scale: sheet ? 1 : 0.98 + 0.02 * t },
      ],
    };
  });
  function close(done: () => void) {
    if (closing.current) return;
    closing.current = true;
    if (quiet) {
      done();
      return;
    }
    progress.set(
      withTiming(
        0,
        {
          duration: motion.exit,
          easing: Easing.bezier(0.23, 1, 0.32, 1),
          reduceMotion: ReduceMotion.System,
        },
        (finished) => {
          if (finished) scheduleOnRN(done);
        },
      ),
    );
  }
  return { backdrop, panel, onLayout, close, closing };
}
