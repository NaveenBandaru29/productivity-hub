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
  useReducedMotion,
  useSharedValue,
  useAnimatedStyle,
  Easing,
  cubicBezier,
  withTiming,
  FadeInDown,
  FadeOut,
  LinearTransition,
  ReduceMotion,
} from "react-native-reanimated";
import * as Haptics from "expo-haptics";

import { showsFocusRing, useTooltip } from "./tooltip";
import { useColors } from "./theme";
import { motion } from "./design";

const MotionPreference = createContext(false);
const easeOut = Easing.bezier(0.23, 1, 0.32, 1);
const pressTiming = {
  duration: motion.fast,
  easing: easeOut,
  reduceMotion: ReduceMotion.System,
};
export const enter = FadeInDown.withInitialValues({
  transform: [{ translateY: 6 }],
})
  .duration(motion.base)
  .easing(easeOut)
  .reduceMotion(ReduceMotion.System);
export const leave = FadeOut.duration(motion.exit).reduceMotion(
  ReduceMotion.System,
);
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
export const slideTiming = { ...pressTiming, duration: motion.slide };
const indicatorTiming = {
  ...pressTiming,
  duration: motion.exit,
  easing: Easing.bezier(0.77, 0, 0.175, 1),
};

// Transition an existing icon in place. Keeping it mounted also keeps its
// space reserved when a choice is cleared or reversed mid-transition.
const iconTransition = {
  transitionProperty: ["transform", "opacity"] as ("transform" | "opacity")[],
  transitionDuration: motion.fast,
  transitionTimingFunction: cubicBezier(0.23, 1, 0.32, 1),
};
// Selected and checked controls change colour in step with their press
// feedback instead of snapping. Callers skip it when motion is reduced.
export const colorTransition = {
  transitionProperty: ["backgroundColor", "borderColor"],
  transitionDuration: motion.fast,
  transitionTimingFunction: cubicBezier(0.23, 1, 0.32, 1),
} as unknown as ViewStyle;

export function StateIcon({
  active,
  children,
  rotate = false,
}: {
  active: boolean;
  children: React.ReactNode;
  rotate?: boolean;
}) {
  const quiet = useQuietMotion();
  return (
    <Animated.View
      pointerEvents="none"
      aria-hidden
      style={[
        !quiet && iconTransition,
        rotate
          ? { transform: [{ rotate: active ? "180deg" : "0deg" }] }
          : {
              opacity: active ? 1 : 0,
              transform: [{ scale: active ? 1 : 0.9 }],
            },
      ]}
    >
      {children}
    </Animated.View>
  );
}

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
    position.set(quiet ? index : withTiming(index, indicatorTiming));
  }, [index, position, quiet]);
  const animated = useAnimatedStyle(() => ({
    transform: vertical
      ? [{ translateY: step * position.get() }]
      : [{ translateX: step * position.get() }],
  }));
  return (
    <Animated.View
      testID={testID}
      pointerEvents="none"
      accessible={false}
      style={[
        style,
        quiet
          ? {
              transform: vertical
                ? [{ translateY: step * index }]
                : [{ translateX: step * index }],
            }
          : animated,
      ]}
    />
  );
}

export function selectionFeedback() {
  if (Platform.OS === "web") return;
  void Haptics.selectionAsync().catch(() => {});
}
/** One firm tick when something is finished or saved, paired with a visible change. */
export function successFeedback() {
  if (Platform.OS === "web") return;
  void Haptics.notificationAsync(
    Haptics.NotificationFeedbackType.Success,
  ).catch(() => {});
}
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type TouchProps = Omit<PressableProps, "style" | "children"> & {
  style?: StyleProp<ViewStyle>;
  feedback?: boolean;
  children: React.ReactNode;
  tooltip?: boolean | string;
  /** Reaches the pressable, for focus and measuring. */
  ref?: React.Ref<React.ComponentRef<typeof Pressable>>;
};

export function Touch({ tooltip, ...props }: TouchProps) {
  const label = tooltip === true ? props.accessibilityLabel : tooltip;
  return label ? (
    <IconTouch {...props} tip={label} />
  ) : (
    <TouchBase {...props} />
  );
}

function IconTouch({ tip, ...props }: TouchProps & { tip: string }) {
  const handlers = useTooltip(tip, props);
  return <TouchBase {...props} {...handlers} />;
}

function TouchBase({
  ref,
  style,
  feedback = false,
  onPress,
  children,
  ...props
}: TouchProps & { ref?: React.Ref<React.ComponentRef<typeof Pressable>> }) {
  const { accent } = useColors();
  const quiet = useQuietMotion(),
    pressed = useSharedValue(0),
    hovered = useSharedValue(0);
  const [focused, setFocused] = useState(false);
  const disabled = props.disabled === true;
  // Loading can disable a control before Pressable dispatches press-out.
  useEffect(() => {
    if (disabled) {
      pressed.set(0);
      hovered.set(0);
    }
  }, [disabled, pressed, hovered]);
  const animated = useAnimatedStyle(() => ({
    transform: [{ scale: quiet || disabled ? 1 : 1 - pressed.get() * 0.03 }],
    // The disabled dim lives here so the animated style cannot override it.
    opacity: disabled ? 0.45 : 1 - pressed.get() * 0.13 - hovered.get() * 0.07,
  }));
  return (
    <AnimatedPressable
      ref={ref}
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
      onHoverIn={(event) => {
        hovered.set(quiet ? 1 : withTiming(1, pressTiming));
        props.onHoverIn?.(event);
      }}
      onHoverOut={(event) => {
        hovered.set(quiet ? 0 : withTiming(0, pressTiming));
        props.onHoverOut?.(event);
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
      onPressIn={(event) => {
        pressed.set(quiet ? 1 : withTiming(1, pressTiming));
        props.onPressIn?.(event);
      }}
      onPressOut={(event) => {
        pressed.set(quiet ? 0 : withTiming(0, pressTiming));
        props.onPressOut?.(event);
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
  if (Platform.OS === "web")
    return <WebReveal style={style}>{children}</WebReveal>;
  return (
    <NativeReveal style={style} exit={exit}>
      {children}
    </NativeReveal>
  );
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
    progress.set(quiet ? 1 : withTiming(1, slideTiming));
  }, [progress, quiet]);
  const animated = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [{ translateY: (1 - progress.get()) * 6 }],
  }));
  return (
    <Animated.View style={[style, !quiet && animated]}>
      {children}
    </Animated.View>
  );
}
