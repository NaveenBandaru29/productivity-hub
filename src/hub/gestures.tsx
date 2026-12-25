import { SymbolIcon } from "./symbols";
import React from "react";
import { Text, View } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { useQuietMotion, rearrange, smooth, snappy } from "./motion";
import { holdFeedback, selectionFeedback } from "./haptics";
import { calendarPageOffset } from "./gesture-decisions";
import { fonts } from "./design";

export function CalendarSwipe({
  children,
  onPage,
}: {
  children: React.ReactNode;
  onPage: (offset: number) => void;
}) {
  const offset = useSharedValue(0),
    quiet = useQuietMotion();
  const pan = usePanGesture({
    activeOffsetX: [-16, 16],
    failOffsetY: [-12, 12],
    onUpdate: (e) => {
      "worklet";
      const delta = e.translationX * 0.22;
      offset.set(quiet ? 0 : delta / (1 + Math.abs(delta) / 32));
    },
    onDeactivate: (e) => {
      "worklet";
      const page = calendarPageOffset(e.translationX, e.velocityX, e.canceled);
      if (page) {
        scheduleOnRN(selectionFeedback);
        scheduleOnRN(onPage, page);
      }
      // Release with the derivative of the same resistance used during drag.
      offset.set(
        quiet
          ? 0
          : withSpring(0, {
              duration: 400,
              dampingRatio: 0.8,
              velocity: e.canceled
                ? 0
                : (e.velocityX * 0.22) /
                  (1 + Math.abs(e.translationX * 0.22) / 32) ** 2,
              overshootClamping: true,
            }),
      );
    },
  });
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: offset.get() }],
  }));
  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={style}>{children}</Animated.View>
    </GestureDetector>
  );
}

export function DraggableWidget({
  children,
  label,
  color,
  background,
  gripColor,
  onDrop,
  onMeasure,
}: {
  children: React.ReactNode;
  label: string;
  color: string;
  background: string;
  gripColor: string;
  onDrop: (distance: number) => void;
  onMeasure: (y: number, height: number) => void;
}) {
  const offset = useSharedValue(0),
    held = useSharedValue(false),
    lift = useSharedValue(0),
    quiet = useQuietMotion();
  const pan = usePanGesture({
    activeOffsetY: [-5, 5],
    onActivate: () => {
      "worklet";
      held.set(true);
      lift.set(quiet ? 1 : withSpring(1, snappy));
      scheduleOnRN(holdFeedback);
    },
    onUpdate: (e) => {
      "worklet";
      offset.set(e.translationY);
    },
    onDeactivate: (e) => {
      "worklet";
      if (!e.canceled) {
        scheduleOnRN(selectionFeedback);
        scheduleOnRN(onDrop, e.translationY);
      }
    },
    onFinalize: () => {
      "worklet";
      if (quiet) {
        offset.set(0);
        lift.set(0);
        held.set(false);
        return;
      }
      // Settle into the new place from under the finger instead of jumping.
      // The row stays above its neighbours until it lands.
      lift.set(withSpring(0, smooth));
      offset.set(
        withSpring(0, smooth, (done) => {
          if (done) held.set(false);
        }),
      );
    },
  });
  const animated = useAnimatedStyle(() => ({
    zIndex: held.get() ? 1 : 0,
    opacity: 1 - lift.get() * 0.1,
    transform: [
      { translateY: offset.get() },
      { scale: 1 + lift.get() * 0.02 },
    ],
  }));
  return (
    <Animated.View
      layout={quiet ? undefined : rearrange}
      onLayout={(e) =>
        onMeasure(e.nativeEvent.layout.y, e.nativeEvent.layout.height)
      }
      style={[
        { backgroundColor: background, paddingStart: 16, paddingEnd: 4 },
        animated,
      ]}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Text
          style={{
            flex: 1,
            color,
            fontSize: 14,
            lineHeight: 20,
            paddingVertical: 8,
            fontFamily: fonts.regular,
          }}
        >
          {label}
        </Text>
        <GestureDetector gesture={pan}>
          <Animated.View
            accessible={false}
            importantForAccessibility="no-hide-descendants"
            style={{
              width: 44,
              paddingStart: 12,
              height: 44,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <SymbolIcon name="grip" color={gripColor} size={18} />
          </Animated.View>
        </GestureDetector>
        {children}
      </View>
    </Animated.View>
  );
}
