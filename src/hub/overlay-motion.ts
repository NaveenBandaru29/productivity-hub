import { useEffect, useRef } from "react";
import {
  Easing,
  ReduceMotion,
  useSharedValue,
  useAnimatedStyle,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { motion } from "./design";
import { useQuietMotion } from "./motion";

// A single transition owns the scrim, panel and dismissal. While closing,
// further backdrop presses cannot settle a second action or the next dialog.
export function useOverlayMotion(key: unknown, sheet: boolean, animate = true) {
  const quiet = useQuietMotion() || !animate;
  const progress = useSharedValue(quiet ? 1 : 0);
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
        : withTiming(1, {
            duration: motion.base,
            easing: Easing.bezier(0.32, 0.72, 0, 1),
            reduceMotion: ReduceMotion.System,
          }),
    );
  }, [key, progress, quiet]);
  const backdrop = useAnimatedStyle(() => ({ opacity: progress.get() }));
  const panel = useAnimatedStyle(() => {
    const t = progress.get();
    return {
      opacity: t,
      transform: [
        { translateY: (1 - t) * (sheet ? 22 : 8) },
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
  return { backdrop, panel, close, closing };
}
