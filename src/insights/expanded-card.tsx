import React, {
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentType,
} from "react";
import {
  BackHandler,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import Animated, {
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";
import { layout, shadow, spacing, typography } from "../hub/design";
import { formatDate } from "../hub/format-date";
import { Icon } from "../hub/icons";
import { InsightFrame } from "../hub/insight-card";
import { Touch, useQuietMotion } from "../hub/motion";
import { TooltipHost } from "../hub/tooltip";
import { OverlayPortal, useOverlayHost } from "../hub/overlay";
import { useColors } from "../hub/ui";
import { localDay } from "../reminders/model";
import type { WeeklyInput } from "./metrics";
import { describeValue, TileBody, type MetricView } from "./overview";
import { measureTarget, placeInLayer, sameRect, type Rect } from "./measure";

// Springs with a set duration, so the popup is never left waiting on a long
// settling tail. Opening has a little give; closing is critically damped and
// lands exactly on the card it came from, then hands the screen back.
const openSpring = {
  duration: 520,
  dampingRatio: 0.8,
  reduceMotion: ReduceMotion.System,
};
const closeSpring = {
  duration: 380,
  dampingRatio: 1,
  reduceMotion: ReduceMotion.System,
};

const border = 1;

function clamp01(value: number) {
  "worklet";
  return Math.min(1, Math.max(0, value));
}

function mix(from: number, to: number, t: number) {
  "worklet";
  return from + (to - from) * t;
}

type ExpandedProps = {
  view: MetricView;
  input: WeeklyInput;
  report?: ComponentType;
  /** The card or day the popup grows from and returns to. */
  source: () => unknown;
  /** The popup grew out of the tile itself, so it shows the tile while moving. */
  fromTile: boolean;
  /** The card is in place over its tile, so the tile can step aside. */
  onReady?: () => void;
  onClosed: () => void;
};

/**
 * On a phone the card is drawn in the app's own overlay layer rather than a
 * `Modal`: a modal is a separate Android window, and positions measured on
 * the screen do not match where things land in it, so the card would start
 * and finish its flight away from the tile. The web keeps its modal, which
 * also traps focus.
 */
export function ExpandedInsight(props: ExpandedProps) {
  const host = useOverlayHost();
  if (Platform.OS !== "web" && host)
    return (
      <OverlayPortal>
        <ExpandedCard {...props} layered />
      </OverlayPortal>
    );
  return <ExpandedCard {...props} layered={false} />;
}

function ExpandedCard({
  layered,
  view,
  input,
  report: Report,
  source,
  fromTile,
  onReady,
  onClosed,
}: ExpandedProps & { layered: boolean }) {
  const c = useColors();
  const quiet = useQuietMotion();
  // Read softly: tests and previews may render without a provider.
  const insets = useContext(SafeAreaInsetsContext) ?? { top: 0, bottom: 0 };
  const windowSize = useWindowDimensions();
  const progress = useSharedValue(0);
  const closingRef = useRef(false);
  const [closing, setClosing] = useState(false);
  const closeButton = useRef<React.ComponentRef<typeof Pressable>>(null);

  // The popup's own layer is the frame of reference. On Android it is a
  // separate window that starts at the top of the screen, while the app's
  // window may start below the status bar, so a position measured on the
  // page is only meaningful once the layer's own offset is taken away.
  const layer = useRef<React.ComponentRef<typeof View>>(null);
  const [size, setSize] = useState<{ width: number; height: number } | null>(
    null,
  );
  // undefined while measuring; null when the platform cannot say.
  const [origin, setOrigin] = useState<Rect | null | undefined>(undefined);
  const W = size?.width ?? windowSize.width;
  const H = size?.height ?? windowSize.height;
  async function locate(): Promise<Rect | null> {
    const [base, at] = await Promise.all([
      measureTarget(layer.current),
      measureTarget(source()),
    ]);
    return at ? placeInLayer(at, base) : null;
  }
  // Measured once the layer exists, and again before closing, so the card
  // returns to wherever its tile is now.
  useEffect(() => {
    let live = true;
    void locate().then((rect) => {
      if (live) setOrigin(rect);
    });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The report is laid out once, unseen, so the card can grow straight to
  // the height it needs instead of leaving empty space under a short report.
  const [fit, setFit] = useState<number | null>(null);
  const [waited, setWaited] = useState(false);

  // A phone gets nearly the whole width; a wide window a centred dialog.
  // Either way the card is only as tall as its content, up to the screen.
  const phone = W < 640;
  const width = phone ? W - spacing.md * 2 : Math.min(640, W - spacing.xxl * 2);
  const top = insets.top + (phone ? spacing.lg : spacing.xxxl);
  const bottom = insets.bottom + (phone ? spacing.lg : spacing.xxxl);
  const room = H - top - bottom;
  const height = Math.min(room, Math.ceil(fit ?? room));
  const target: Rect = {
    x: (W - width) / 2,
    y: top + (room - height) / 2,
    width,
    height,
  };
  const from: Rect = origin ?? {
    x: target.x + target.width * 0.04,
    y: target.y + target.height * 0.04,
    width: target.width * 0.92,
    height: target.height * 0.92,
  };
  const fade = !origin;

  // Start once the card knows where it comes from and the content has a
  // height, or after a moment if the platform never reports one.
  const ready = origin !== undefined && (fit !== null || waited);
  const measured = fit !== null;
  useEffect(() => {
    // Nothing to wait for once measured; a late timer would re-render the
    // whole report in the middle of the animation.
    if (measured) return;
    const id = setTimeout(() => setWaited(true), 80);
    return () => clearTimeout(id);
  }, [measured]);
  useEffect(() => {
    if (!ready) return;
    let frame = 0;
    let focus: ReturnType<typeof setTimeout> | undefined;
    if (quiet) {
      onReady?.();
      progress.set(1);
    } else
      // Two frames for the report's first paint, which is the costly one,
      // while the card still sits where the tile was. The flight then has
      // nothing new to draw. The tile steps aside only once the card is
      // drawn over it, so there is never a frame with neither.
      frame = requestAnimationFrame(() => {
        onReady?.();
        frame = requestAnimationFrame(() =>
          progress.set(withSpring(1, openSpring)),
        );
      });
    if (Platform.OS === "web")
      // After the card lands: moving focus mid-flight costs a frame or two.
      focus = setTimeout(
        () => closeButton.current?.focus?.(),
        quiet ? 0 : openSpring.duration + 40,
      );
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(focus);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [progress, quiet, ready]);

  const finished = useRef(false);
  function finish() {
    if (finished.current) return;
    finished.current = true;
    onClosed();
  }
  const fallback = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(fallback.current), []);
  async function close() {
    if (closingRef.current) return;
    closingRef.current = true;
    setClosing(true);
    if (quiet) {
      finish();
      return;
    }
    // A modal left on screen blocks every touch, so it never outlives its
    // animation, even if frames stop arriving (the app went to the background).
    fallback.current = setTimeout(finish, 200 + closeSpring.duration * 1.6);
    // Where the tile is now, in case the screen changed while the card was
    // open. The flight back starts once that position is in place.
    const home = origin ? await locate() : null;
    if (home && !sameRect(home, origin!)) setOrigin(home);
    setReturning(true);
  }
  const [returning, setReturning] = useState(false);
  useEffect(() => {
    if (!returning) return;
    progress.set(
      withSpring(0, closeSpring, (done) => {
        if (done) scheduleOnRN(finish);
      }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [returning, progress]);

  const backdrop = useAnimatedStyle(() => ({
    opacity: clamp01(progress.get()),
  }));
  // Only the empty card surface changes size, so nothing inside reflows while
  // it moves. Text and charts cross-fade on top at their final size.
  const shell = useAnimatedStyle(() => {
    const t = progress.get();
    return {
      left: mix(from.x, target.x, t),
      top: mix(from.y, target.y, t),
      width: mix(from.width, target.width, t),
      height: mix(from.height, target.height, t),
      opacity: fade ? clamp01(t * 2) : 1,
    };
  });
  const ghost = useAnimatedStyle(() => ({
    opacity: fromTile ? 1 - clamp01(progress.get() / 0.35) : 0,
  }));
  // The report stays put at its final size while the card opens around it,
  // so the card reveals it rather than stretching it.
  const content = useAnimatedStyle(() => {
    const t = progress.get();
    const shown = clamp01((t - 0.45) / 0.55);
    return {
      // Never quite zero, so the report is painted before it is revealed and
      // the first visible frame has nothing new to draw.
      opacity: Math.max(0.01, shown),
      transform: [
        { translateX: target.x - mix(from.x, target.x, t) - border },
        {
          translateY:
            target.y - mix(from.y, target.y, t) - border + (1 - shown) * 10,
        },
      ],
    };
  });

  const name = view.module.shortName ?? view.module.name;

  // Android Back closes the card; a modal gets this through onRequestClose.
  const closeRef = useRef(close);
  useLayoutEffect(() => {
    closeRef.current = close;
  });
  useEffect(() => {
    if (!layered) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      void closeRef.current();
      return true;
    });
    return () => sub.remove();
  }, [layered]);

  const card = (
    <View
      ref={layer}
      collapsable={false}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        setSize((now) =>
          now && now.width === width && now.height === height
            ? now
            : { width, height },
        );
      }}
      style={StyleSheet.absoluteFill}
      pointerEvents={closing ? "none" : "auto"}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          backdrop,
          {
            backgroundColor: c.dark
              ? "rgba(3, 6, 10, 0.72)"
              : "rgba(14, 20, 28, 0.38)",
          },
        ]}
      />
      <Pressable
        accessible={false}
        importantForAccessibility="no"
        style={StyleSheet.absoluteFill}
        onPress={close}
      />
      <Animated.View
        pointerEvents="box-none"
        style={[
          styles.shell,
          {
            backgroundColor: c.surface,
            borderColor: c.border,
            boxShadow: c.dark ? shadow.floatingDark : shadow.floating,
          },
          shell,
        ]}
      >
        {fromTile && origin ? (
          <Animated.View
            pointerEvents="none"
            aria-hidden
            style={[
              styles.ghost,
              { width: origin.width, height: origin.height },
              ghost,
            ]}
          >
            <TileBody view={view} input={input} />
          </Animated.View>
        ) : null}
        <Animated.View
          role="dialog"
          aria-modal
          accessibilityViewIsModal
          accessibilityLabel={name + " report"}
          style={[
            styles.content,
            { width: target.width, height: target.height },
            content,
          ]}
        >
          <ScrollView
            showsVerticalScrollIndicator={false}
            onContentSizeChange={(_, h) => setFit(h)}
            contentContainerStyle={styles.scroll}
          >
            <ReportBody view={view} input={input} report={Report} />
          </ScrollView>
          <Touch
            ref={closeButton}
            accessibilityRole="button"
            accessibilityLabel={"Close " + name + " report"}
            tooltip
            onPress={close}
            style={[
              styles.close,
              { backgroundColor: c.bg, borderColor: c.border },
            ]}
          >
            <Icon name="close" size={18} color={c.fg} />
          </Touch>
        </Animated.View>
      </Animated.View>
    </View>
  );
  if (layered) return card;
  return (
    <Modal
      transparent
      visible
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={close}
    >
      <TooltipHost>{card}</TooltipHost>
    </Modal>
  );
}

/**
 * Everything inside the card. Kept apart so the card's own state changes
 * (measuring, closing) never re-render the report while it is moving.
 */
const ReportBody = React.memo(function ReportBody({
  view,
  input,
  report: Report,
}: {
  view: MetricView;
  input: WeeklyInput;
  report?: ComponentType;
}) {
  const c = useColors();
  const { metric, summary } = view;
  const best = summary.week.reduce<(typeof summary.week)[number] | null>(
    (top, d) => (d.value && (!top || d.value > (top.value ?? 0)) ? d : top),
    null,
  );
  const stats = [
    { label: "This week", value: describeValue(view, input) },
    {
      label: "Week before",
      value:
        summary.previous === null
          ? (metric.unmeasured ?? "Not measured")
          : metric.format(summary.previous, input),
    },
    {
      label: "Best day",
      value: best
        ? localDay(best.date).toLocaleDateString(undefined, {
            weekday: "short",
          }) +
          " " +
          formatDate(best.date).slice(0, 6) +
          " · " +
          metric.format(best.value!, input)
        : "None yet",
    },
    ...(summary.goal !== null
      ? [{ label: "Daily goal", value: metric.format(summary.goal, input) }]
      : []),
  ];

  return (
    <>
      <View style={styles.header}>
        <View style={styles.headerBody}>
          <TileBody view={view} input={input} />
        </View>
      </View>
      <View style={styles.stats}>
        {stats.map((s) => (
          <View
            key={s.label}
            style={[styles.stat, { backgroundColor: c.wash }]}
          >
            <Text style={[typography.caption, { color: c.muted }]}>
              {s.label}
            </Text>
            <Text style={[typography.bodyStrong, { color: c.fg }]}>
              {s.value}
            </Text>
          </View>
        ))}
      </View>
      {Report ? (
        <View style={[styles.report, { borderColor: c.divider }]}>
          <InsightFrame.Provider value="flat">
            <Report />
          </InsightFrame.Provider>
        </View>
      ) : null}
    </>
  );
});

const styles = StyleSheet.create({
  shell: {
    position: "absolute",
    borderWidth: border,
    borderRadius: layout.radius,
    overflow: "hidden",
  },
  ghost: {
    position: "absolute",
    left: 0,
    top: 0,
    paddingHorizontal: spacing.lg,
    paddingVertical: 14,
    gap: spacing.sm,
  },
  content: { position: "absolute", left: 0, top: 0 },
  scroll: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xl },
  // Leaves room for the close button on the right of the tile's heading.
  header: { paddingEnd: layout.touchTarget + spacing.xs },
  headerBody: { gap: spacing.sm },
  stats: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  stat: {
    flexGrow: 1,
    flexBasis: 128,
    borderRadius: layout.controlRadius,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: 2,
  },
  report: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: spacing.lg },
  close: {
    position: "absolute",
    top: spacing.sm,
    right: spacing.sm,
    width: layout.touchTarget,
    height: layout.touchTarget,
    borderRadius: layout.touchTarget / 2,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
  },
});
