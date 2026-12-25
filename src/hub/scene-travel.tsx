import { router, type Href } from "expo-router";
import React, { useContext, useEffect, useRef, useState } from "react";
import { StyleSheet, useWindowDimensions } from "react-native";
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";
import { measureTarget } from "../insights/measure";
import { curves, layout, motion } from "./design";
import { OverlayPortal, useOverlayHost } from "./overlay";
import { useQuietMotion } from "./motion";
import { Landscape } from "./scene";
import { posed } from "./scene-tools";
import { sceneHeights, useTrip, type Trip } from "./scene-trip";
import { useColors } from "./theme";

/**
 * Opening a tool from its picture: the picture itself grows into the
 * landscape at the top of the screen while the page's paper rises under it.
 * The screen mounts once this layer hides the old one, so neither the swap
 * nor the wait is ever seen.
 */
let trips = 0;

/** By now the picture and the paper cover the old page. */
const covered = 230;

export function useSceneTravel() {
  const quiet = useQuietMotion();
  const host = useOverlayHost();
  return (to: Href, picture: unknown, poster: Pick<Trip, "scene" | "radius" | "pose" | "field">) => {
    if (useTrip.getState().trip) return;
    if (quiet || !host) {
      router.push(to);
      return;
    }
    void measureTarget(picture).then((from) => {
      if (!from) router.push(to);
      else if (!useTrip.getState().trip)
        useTrip.setState({ landed: false, trip: { id: ++trips, from, to, ...poster } });
    });
  };
}

/** Draws the trip. Mount once, beside the navigator. */
export function SceneTravel() {
  const trip = useTrip((s) => s.trip);
  if (!trip) return null;
  return (
    <OverlayPortal>
      <Flight key={trip.id} trip={trip} />
    </OverlayPortal>
  );
}

function done() {
  useTrip.setState({ trip: null });
}

function Flight({ trip }: { trip: Trip }) {
  const c = useColors();
  const { width, height } = useWindowDimensions();
  const top = useContext(SafeAreaInsetsContext)?.top ?? 0;
  const { from, radius, scene, to, field } = trip;
  const landed = useTrip((s) => s.landed);
  // Fixed for the flight, whatever the page measures meanwhile.
  const [view] = useState(top + (sceneHeights[scene] ?? 238) + layout.sheetRadius);
  const started = useRef(0);
  // The object leaves from exactly where the poster draws it.
  const small = Math.max(from.width / width, from.height / view);
  const pose = {
    at: (from.width * trip.pose.at) / small / width,
    bottom: trip.pose.bottom / small,
    size: trip.pose.size / small,
  };
  const go = useSharedValue(0);
  const leave = useSharedValue(1);
  useEffect(() => {
    go.set(
      withTiming(1, {
        duration: motion.travel,
        easing: Easing.bezier(...curves.sheet),
      }),
    );
    started.current = Date.now();
    const open = setTimeout(() => router.push(to), covered);
    // Never leave a layer behind if the page fails to report.
    const fallback = setTimeout(done, 2500);
    return () => {
      clearTimeout(open);
      clearTimeout(fallback);
    };
  }, [go, to]);
  useEffect(() => {
    if (!landed) return;
    const rest = Math.max(0, motion.travel - 40 - (Date.now() - started.current));
    leave.set(
      withDelay(
        rest,
        withTiming(0, { duration: motion.exit }, () => scheduleOnRN(done)),
      ),
    );
  }, [landed, leave]);
  const frame = useAnimatedStyle(() => {
    const t = go.get();
    return {
      left: interpolate(t, [0, 1], [from.x, 0]),
      top: interpolate(t, [0, 1], [from.y, 0]),
      width: interpolate(t, [0, 1], [from.width, width]),
      height: interpolate(t, [0, 1], [from.height, view]),
      borderRadius: interpolate(t, [0, 1], [radius, 0]),
    };
  });
  const picture = useAnimatedStyle(() => {
    const t = go.get();
    return { transform: [{ scale: small + (1 - small) * t }] };
  });
  const paper = useAnimatedStyle(() => ({
    transform: [
      { translateY: interpolate(go.get(), [0, 1], [height, view - layout.sheetRadius]) },
    ],
  }));
  const all = useAnimatedStyle(() => ({ opacity: leave.get() }));
  return (
    <Animated.View pointerEvents="none" aria-hidden style={[StyleSheet.absoluteFill, all]}>
      <Animated.View style={[styles.frame, frame]}>
        <Animated.View style={[styles.picture, { width, height: view }, picture]}>
          <Landscape scene={scene} pose={pose} field={field} flight={go} progress={posed[scene]} />
        </Animated.View>
      </Animated.View>
      <Animated.View style={[styles.paper, { height, backgroundColor: c.bg }, paper]} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  frame: { position: "absolute", overflow: "hidden" },
  // Grows from the ground up, the way the land is drawn.
  picture: { position: "absolute", left: 0, bottom: 0, transformOrigin: "left bottom" },
  paper: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    borderTopLeftRadius: layout.sheetRadius,
    borderTopRightRadius: layout.sheetRadius,
  },
});
