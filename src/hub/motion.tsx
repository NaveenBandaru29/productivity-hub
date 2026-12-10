import React, { createContext, useContext, useEffect, useState } from "react";
import {
  AccessibilityInfo,
  I18nManager,
  Platform,
  Pressable,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import Animated, {
  Easing,
  useReducedMotion,
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  FadeInDown,
  FadeOut,
  LinearTransition,
  ReduceMotion,
} from "react-native-reanimated";
import * as Haptics from "expo-haptics";

import { useColors } from "./theme";
import { motion } from "./design";

const MotionPreference = createContext(false);
const spring = { ...motion.spring, reduceMotion: ReduceMotion.System };
export const enter = FadeInDown.withInitialValues({
  transform: [{ translateY: 6 }],
})
  .duration(motion.base)
  .reduceMotion(ReduceMotion.System);
export const leave = FadeOut.duration(110).reduceMotion(ReduceMotion.System);
export const rearrange = LinearTransition.duration(180).reduceMotion(
  ReduceMotion.System,
);
export function MotionProvider({ children }: { children: React.ReactNode }) {
  const initial = useReducedMotion();
  const [reduced, setReduced] = useState(initial);
  useEffect(() => {
    let current = true;
    const sub = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      (value) => {
        current = false;
        setReduced(value);
      },
    );
    AccessibilityInfo.isReduceMotionEnabled()
      .then((value) => {
        if (current) setReduced(value);
      })
      .catch(() => {});
    return () => {
      current = false;
      sub.remove();
    };
  }, []);
  return (
    <MotionPreference.Provider value={reduced}>
      {children}
    </MotionPreference.Provider>
  );
}
export function useQuietMotion() {
  return useContext(MotionPreference);
}
export const slideTiming = {
  duration: motion.slide,
  easing: Easing.out(Easing.cubic),
  reduceMotion: ReduceMotion.System,
};

export function SlidingHighlight({
  index,
  slot,
  style,
  testID,
  vertical = false,
}: {
  index: number;
  slot: number;
  style: StyleProp<ViewStyle>;
  testID?: string;
  vertical?: boolean;
}) {
  const quiet = useQuietMotion();
  const position = useSharedValue(index);
  const step = !vertical && I18nManager.isRTL ? -slot : slot;
  useEffect(() => {
    position.value = quiet ? index : withTiming(index, slideTiming);
  }, [index, position, quiet]);
  const animated = useAnimatedStyle(() => ({
    transform: vertical ? [{ translateY: step * position.value }] : [{ translateX: step * position.value }],
  }));
  return (
    <Animated.View
      testID={testID}
      pointerEvents="none"
      accessible={false}
      style={[
        style,
        quiet ? { transform: vertical ? [{ translateY: step * index }] : [{ translateX: step * index }] } : animated,
      ]}
    />
  );
}

export function selectionFeedback() {
  void Haptics.selectionAsync().catch(() => {});
}
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** A ring around a control is for keyboard travel, not for every tap. */
function showsFocusRing(event: { target?: unknown }) {
  if (Platform.OS !== "web") return true;
  const element = event.target as HTMLElement | undefined;
  return Boolean(element?.matches?.(":focus-visible"));
}
export function Touch({
  style,
  feedback = false,
  onPress,
  children,
  ...props
}: Omit<PressableProps, "style" | "children"> & {
  style?: StyleProp<ViewStyle>;
  feedback?: boolean;
  children: React.ReactNode;
}) {
  const { accent } = useColors();
  const quiet = useQuietMotion(),
    pressed = useSharedValue(0),
    hovered = useSharedValue(0);
  const [focused, setFocused] = useState(false);
  const disabled = props.disabled === true;
  const animated = useAnimatedStyle(() => ({
    transform: [{ scale: quiet ? 1 : 1 - pressed.value * 0.027 }],
    // The disabled dim lives here so the animated style cannot override it.
    opacity: (disabled ? 0.45 : 1) * (1 - pressed.value * 0.13 - hovered.value * 0.07),
  }));
  return (
    <AnimatedPressable
      {...props}
      aria-checked={props["aria-checked"] ?? props.accessibilityState?.checked}
      aria-expanded={
        props["aria-expanded"] ?? props.accessibilityState?.expanded
      }
      onFocus={(e) => {
        setFocused(showsFocusRing(e as unknown as { target?: unknown }));
        props.onFocus?.(e);
      }}
      onBlur={(e) => {
        setFocused(false);
        props.onBlur?.(e);
      }}
      onHoverIn={() => {
        hovered.value = quiet ? 1 : withTiming(1, { duration: 120 });
      }}
      onHoverOut={() => {
        hovered.value = quiet ? 0 : withTiming(0, { duration: 120 });
      }}
      style={[
        style,
        animated,
        focused && {
          outlineWidth: 2,
          outlineStyle: "solid",
          outlineColor: accent,
          outlineOffset: 2,
        },
      ]}
      onPressIn={() => {
        pressed.value = quiet ? 1 : withTiming(1, { duration: 75 });
      }}
      onPressOut={() => {
        pressed.value = quiet ? 0 : withSpring(0, spring);
      }}
      onPress={(event) => {
        if (feedback && !quiet) selectionFeedback();
        onPress?.(event);
      }}
    >
      {children}
    </AnimatedPressable>
  );
}
export function Reveal({
  children,
  style,
  exit = true,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  exit?: boolean;
}) {
  if (Platform.OS === "web") return <WebReveal style={style}>{children}</WebReveal>;
  return <NativeReveal style={style} exit={exit}>{children}</NativeReveal>;
}

function NativeReveal({
  children,
  style,
  exit,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  exit: boolean;
}) {
  const quiet = useQuietMotion();
  return (
    <Animated.View
      entering={quiet ? undefined : enter}
      exiting={!quiet && exit ? leave : undefined}
      layout={quiet ? undefined : rearrange}
      style={style}
    >
      {children}
    </Animated.View>
  );
}

// Animate the view itself in the browser so route changes keep its layout and DOM children intact.
function WebReveal({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const quiet = useQuietMotion();
  const progress = useSharedValue(quiet ? 1 : 0);
  useEffect(() => {
    progress.value = quiet ? 1 : withTiming(1, slideTiming);
  }, [progress, quiet]);
  const animated = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ translateY: (1 - progress.value) * 6 }],
  }));
  return <Animated.View style={[style, !quiet && animated]}>{children}</Animated.View>;
}
