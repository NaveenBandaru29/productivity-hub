import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  I18nManager,
  Platform,
  Pressable,
  type PressableProps,
  type StyleProp,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import Animated, {
  useReducedMotion,
  useSharedValue,
  useAnimatedStyle,
  Easing,
  cubicBezier,
  withSpring,
  withTiming,
  FadeInDown,
  FadeOut,
  LinearTransition,
  ReduceMotion,
} from "react-native-reanimated";
import { holdFeedback, selectionFeedback, tapFeedback } from "./haptics";

import { showsFocusRing, useTooltip } from "./tooltip";
import { useColors } from "./theme";
import { layout, motion, springs } from "./design";

const MotionPreference = createContext(false);
const easeOut = Easing.bezier(0.23, 1, 0.32, 1);
const pressTiming = {
  duration: motion.fast,
  easing: easeOut,
  reduceMotion: ReduceMotion.System,
};
const system = { reduceMotion: ReduceMotion.System };
export const snappy = { ...springs.snappy, ...system };
export const smooth = { ...springs.smooth, ...system };
export const fill = { ...springs.fill, ...system };
export const bouncy = { ...springs.bouncy, ...system };
/** One highlight crossing the dock: a little slower, so the eye can follow. */
const glide = { duration: 380, dampingRatio: 0.82, ...system };
export const enter = FadeInDown.withInitialValues({
  transform: [{ translateY: 10 }],
})
  .springify(springs.smooth.duration)
  .dampingRatio(springs.smooth.dampingRatio)
  .reduceMotion(ReduceMotion.System);
export const leave = FadeOut.duration(motion.exit).reduceMotion(
  ReduceMotion.System,
);
export const rearrange = LinearTransition.springify(springs.smooth.duration)
  .dampingRatio(springs.smooth.dampingRatio)
  .reduceMotion(ReduceMotion.System);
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
              transform: [{ scale: active ? 1 : 0.6 }],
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
  stretch = false,
}: {
  index: number;
  slot: number;
  style: StyleProp<ViewStyle>;
  testID?: string;
  vertical?: boolean;
  /** Lengthen with speed, for the one highlight that crosses the screen. */
  stretch?: boolean;
}) {
  const quiet = useQuietMotion();
  const position = useSharedValue(index);
  const from = useSharedValue(index);
  const to = useSharedValue(index);
  const step = !vertical && I18nManager.isRTL ? -slot : slot;
  useEffect(() => {
    from.set(position.get());
    to.set(index);
    position.set(quiet ? index : withSpring(index, stretch ? glide : snappy));
  }, [from, index, position, quiet, stretch, to]);
  const animated = useAnimatedStyle(() => {
    if (vertical) return { transform: [{ translateY: step * position.get() }] };
    const whole = to.get() - from.get();
    const gone = whole ? (position.get() - from.get()) / whole : 1;
    const pull = stretch ? Math.sin(Math.PI * Math.min(1, Math.max(0, gone))) : 0;
    return {
      transform: [
        { translateX: step * position.get() },
        { scaleX: 1 + 0.22 * pull },
        { scaleY: 1 - 0.1 * pull },
      ],
    };
  });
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

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type TouchProps = Omit<PressableProps, "style" | "children"> & {
  style?: StyleProp<ViewStyle>;
  /** On for a control that changes a choice. Every other press is a light tap. */
  feedback?: boolean;
  children: React.ReactNode;
  tooltip?: boolean | string;
  /** Reaches the pressable, for focus and measuring. */
  ref?: React.Ref<React.ComponentRef<typeof Pressable>>;
};

/** The invisible margin that brings a small control up to `layout.reach`. */
export function touchSlop(width: number, height: number) {
  // Capped, so a slim link never takes a press meant for the row beside it.
  const gap = (size: number) => Math.min(8, Math.max(0, (layout.reach - size) / 2));
  const x = gap(width),
    y = gap(height);
  return x || y ? { top: y, bottom: y, left: x, right: x } : undefined;
}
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
  onLongPress,
  children,
  ...props
}: TouchProps & { ref?: React.Ref<React.ComponentRef<typeof Pressable>> }) {
  const { accent } = useColors();
  const quiet = useQuietMotion(),
    pressed = useSharedValue(0),
    hovered = useSharedValue(0);
  const [focused, setFocused] = useState(false);
  const [slop, setSlop] = useState<ReturnType<typeof touchSlop>>();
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
      hitSlop={props.hitSlop ?? slop}
      onLayout={(event) => {
        const { width, height } = event.nativeEvent.layout;
        const next = touchSlop(width, height);
        setSlop((last) =>
          last?.top === next?.top && last?.left === next?.left ? last : next,
        );
        props.onLayout?.(event);
      }}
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
        pressed.set(quiet ? 0 : withSpring(0, snappy));
        props.onPressOut?.(event);
      }}
      onPress={(event) => {
        if (feedback) selectionFeedback();
        else tapFeedback();
        onPress?.(event);
      }}
      onLongPress={
        onLongPress &&
        ((event) => {
          holdFeedback();
          onLongPress(event);
        })
      }
    >
      {children}
    </AnimatedPressable>
  );
}
/**
 * A number that answers when it changes: the new one rises in after a gain and
 * drops in after a loss. The first one shown stays still.
 */
export function ValueText({
  value,
  style,
  children,
  ...props
}: Omit<TextProps, "style"> & {
  /** What decides the direction. */
  value: number;
  style?: StyleProp<TextStyle>;
}) {
  const quiet = useQuietMotion();
  const previous = useRef(value);
  const settle = useSharedValue(1);
  const from = useSharedValue(0);
  useEffect(() => {
    const change = value - previous.current;
    previous.current = value;
    if (!change || quiet) return;
    from.set(change > 0 ? 14 : -14);
    settle.set(0);
    settle.set(withSpring(1, snappy));
  }, [from, quiet, settle, value]);
  const animated = useAnimatedStyle(() => ({
    opacity: 0.25 + 0.75 * Math.min(1, settle.get()),
    transform: [{ translateY: from.get() * (1 - settle.get()) }],
  }));
  return (
    <Animated.Text {...props} style={[style, animated]}>
      {children}
    </Animated.Text>
  );
}

export function Reveal({
  children,
  style,
  exit = true,
  glide = true,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  exit?: boolean;
  /** Animates to a new position. Turn it off inside a bar that moves by itself. */
  glide?: boolean;
}) {
  if (Platform.OS === "web")
    return <WebReveal style={style}>{children}</WebReveal>;
  return (
    <NativeReveal style={style} exit={exit} glide={glide}>
      {children}
    </NativeReveal>
  );
}

function NativeReveal({
  children,
  style,
  exit,
  glide,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  exit: boolean;
  glide: boolean;
}) {
  const quiet = useQuietMotion();
  return (
    <Animated.View
      entering={quiet ? undefined : enter}
      exiting={!quiet && exit ? leave : undefined}
      layout={quiet || !glide ? undefined : rearrange}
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
    progress.set(quiet ? 1 : withSpring(1, smooth));
  }, [progress, quiet]);
  const animated = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [{ translateY: (1 - progress.get()) * 10 }],
  }));
  return (
    <Animated.View style={[style, !quiet && animated]}>
      {children}
    </Animated.View>
  );
}
