import { useMemo, useRef, type ComponentRef } from "react";
import { StyleSheet, Text, View, useWindowDimensions } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  type SharedValue,
} from "react-native-reanimated";
import { modules, shelves, type HubModule } from "../../src/hub/registry";
import { GroupLabel, Page, run, useColors, useNow } from "../../src/hub/ui";
import { Reveal, SlidingHighlight, Touch, snappy, useQuietMotion } from "../../src/hub/motion";
import { objectSize } from "../../src/hub/scene";
import { ToolObject, posed, toolField, type ToolName } from "../../src/hub/scene-tools";
import { useSceneTravel } from "../../src/hub/scene-travel";
import { SymbolIcon } from "../../src/hub/symbols";
import { layout, shadow, spacing, typography } from "../../src/hub/design";
import { setSetting, settings, useHub } from "../../src/hub/storage";
import type { AppsLayout } from "../../src/hub/backup";
import { todayLine } from "../../src/insights/today-line";
import type { WeeklyInput } from "../../src/insights/metrics";
import { dayKey } from "../../src/reminders/model";
import { useWellbeingUsage } from "../../src/wellbeing/usage-context";

const layouts = [
  { view: "cards", label: "Card view", icon: "listView" },
  { view: "grid", label: "App grid view", icon: "gridView" },
] as const;
const slot = 40;

function LayoutSwitch({ selected }: { selected: AppsLayout }) {
  const c = useColors();
  return (
    <View
      role="group"
      accessibilityLabel="App layout"
      style={[
        styles.switcher,
        { backgroundColor: c.track },
      ]}
    >
      <SlidingHighlight
        index={selected === "grid" ? 1 : 0}
        slot={slot}
        style={[
          styles.highlight,
          { backgroundColor: c.dark ? c.elevated : c.surface },
        ]}
      />
      {layouts.map(({ view, label, icon }) => (
        <Touch
          key={view}
          feedback
          accessibilityRole="button"
          tooltip
          accessibilityLabel={label}
          aria-pressed={view === selected}
          accessibilityState={{ selected: view === selected }}
          hitSlop={{
            top: 6,
            bottom: 6,
            left: view === "cards" ? 6 : 0,
            right: view === "grid" ? 6 : 0,
          }}
          onPress={() => {
            if (view !== selected)
              run(() => setSetting({ key: "appsLayout", view }));
          }}
          style={styles.segment}
        >
          <SymbolIcon
            name={icon}
            size={24}
            color={view === selected ? c.fg : c.muted}
          />
        </Touch>
      ))}
    </View>
  );
}

/** How each shelf splits its row, so no two shelves look alike. */
const shares: Record<string, number> = { pomodoro: 1.18, steps: 1.25 };
/** These get a poster of their own width. */
const broad = new Set(["reminders", "expenses", "notes"]);

type Shape = "broad" | "tall" | "icon";
const poses = {
  broad: { at: 0.745, bottom: 14, size: 0.94 },
  tall: { at: 0.5, bottom: 0, size: 0.7 },
  icon: { at: 0.5, bottom: 13, size: 0.52 },
} as const;
const artHeight = 128;

/**
 * A tool as a poster in its own colour. The object leans in under a finger,
 * drifts a little slower than its poster as the wall scrolls, and grows into
 * the top of the screen it opens.
 */
function Poster({
  app,
  shape,
  today,
  travel,
  shelf,
}: {
  app: HubModule;
  shape: Shape;
  today: string | null;
  travel: SharedValue<number>;
  /** Where the poster's shelf starts on the page. */
  shelf: SharedValue<number>;
}) {
  const c = useColors();
  const quiet = useQuietMotion();
  const go = useSceneTravel();
  const { height: screen, width } = useWindowDimensions();
  const poster = useRef<ComponentRef<typeof View>>(null);
  const size = useRef({ height: 0 });
  const own = useSharedValue(0);
  const held = useSharedValue(0);
  const tool = app.id as ToolName;
  const p = useMemo(() => toolField(tool, c.dark), [tool, c.dark]);
  // A small phone keeps the object clear of the words beside it.
  const pose =
    shape === "broad" && width < 360 ? { ...poses.broad, at: 0.77, size: 0.74 } : poses[shape];
  const icon = shape === "icon";
  const drifts = !quiet && !icon;
  const art = useAnimatedStyle(() => {
    const from = (shelf.get() + own.get() - travel.get()) / screen - 0.45;
    return {
      transform: [
        { translateY: drifts ? Math.max(-1, Math.min(1, from)) * 12 : 0 },
        { scale: 1 + held.get() * 0.07 },
        { rotate: `${held.get() * -2.5}deg` },
      ],
    };
  });
  const [w, h] = objectSize;
  const name = icon ? (app.shortName ?? app.name) : app.name;
  const words = (
    <View style={[shape === "broad" ? styles.broadCopy : styles.tallCopy, { pointerEvents: "none" }]}>
      <Text style={[typography.section, styles.name, { color: p.ink }]}>{name}</Text>
      <Text style={[typography.caption, { color: p.soft }]}>{app.description}</Text>
      {today && <Text style={[typography.label, styles.today, { color: p.ink }]}>{today}</Text>}
    </View>
  );
  return (
    <Touch
      accessibilityRole="button"
      accessibilityLabel={app.name}
      accessibilityHint={app.description}
      accessibilityValue={today ? { text: today } : undefined}
      onLayout={(e) => own.set(e.nativeEvent.layout.y)}
      onPressIn={() => held.set(quiet ? 0 : withSpring(1, snappy))}
      onPressOut={() => held.set(quiet ? 0 : withSpring(0, snappy))}
      onPress={() => {
        // A tall poster stands its object above the words.
        const foot = shape === "tall" ? size.current.height - artHeight : 0;
        go(app.entry, poster.current, {
          scene: tool,
          radius: styles.poster.borderRadius,
          field: p.field,
          pose: { ...pose, bottom: foot + pose.bottom },
        });
      }}
      style={icon ? styles.icon : { flex: shares[app.id] ?? 1, minWidth: 0 }}
    >
      <View
        ref={poster}
        collapsable={false}
        onLayout={(e) => {
          size.current.height = e.nativeEvent.layout.height;
        }}
        style={[
          styles.poster,
          icon ? styles.square : styles.grow,
          shape === "broad" && styles.broad,
          { backgroundColor: p.field },
        ]}
      >
        <View pointerEvents="none" style={shape === "tall" ? styles.art : StyleSheet.absoluteFill}>
          <Animated.View
            style={[
              styles.object,
              {
                left: `${pose.at * 100}%`,
                bottom: pose.bottom,
                width: w * pose.size,
                height: h * pose.size,
                marginLeft: (-w / 2) * pose.size,
              },
              art,
            ]}
          >
            <ToolObject tool={tool} paint={p.paint} progress={posed[tool] ?? null} />
          </Animated.View>
        </View>
        {!icon && words}
      </View>
      {icon && (
        <Text style={[typography.label, styles.iconName, { color: c.fg }]}>{name}</Text>
      )}
    </Touch>
  );
}

function Shelf({
  title,
  apps,
  wide,
  narrow,
  input,
  travel,
}: {
  title: string;
  apps: HubModule[];
  wide: boolean;
  narrow: boolean;
  input: WeeklyInput;
  travel: SharedValue<number>;
}) {
  const top = useSharedValue(0);
  const poster = (app: HubModule, shape: Shape) => (
    <Poster
      key={app.id}
      app={app}
      shape={shape}
      today={todayLine(app, input)}
      travel={travel}
      shelf={top}
    />
  );
  const lone = wide ? [] : apps.filter((a) => narrow || broad.has(a.id));
  const row = apps.filter((a) => !lone.includes(a));
  return (
    <View onLayout={(e) => top.set(e.nativeEvent.layout.y)} style={styles.shelf}>
      <GroupLabel>{title}</GroupLabel>
      {lone.map((app) => (
        <View key={app.id} style={styles.line}>{poster(app, narrow ? "tall" : "broad")}</View>
      ))}
      {row.length > 0 && <View style={styles.line}>{row.map((app) => poster(app, "tall"))}</View>}
    </View>
  );
}

export default function Apps() {
  const rows = useHub((s) => s.rows);
  const view = settings(rows).appsLayout;
  const grid = view === "grid";
  const { width, fontScale } = useWindowDimensions();
  const room = width / fontScale;
  const travel = useSharedValue(0);
  const still = useSharedValue(0);
  const { days: usage } = useWellbeingUsage();
  const today = dayKey(useNow());
  const input = useMemo(() => ({ rows, usage, today }), [rows, usage, today]);
  const columns = room >= layout.tablet ? 5 : room >= 300 ? 3 : 2;
  return (
    <Page
      title="Apps"
      travel={travel}
      titleAction={<LayoutSwitch selected={view} />}
    >
      <Reveal key={view} exit={false}>
        {grid ? (
          <View style={styles.icons}>
            {modules.map((app) => (
              <View key={app.id} style={{ width: `${100 / columns}%`, padding: spacing.sm }}>
                <Poster app={app} shape="icon" today={todayLine(app, input)} travel={still} shelf={still} />
              </View>
            ))}
          </View>
        ) : (
          <View style={styles.wall}>
            {shelves.map((shelf) => (
              <Shelf
                key={shelf.title}
                {...shelf}
                wide={room >= layout.tablet}
                narrow={room < 300}
                input={input}
                travel={travel}
              />
            ))}
          </View>
        )}
      </Reveal>
    </Page>
  );
}

const styles = StyleSheet.create({
  switcher: {
    flexDirection: "row",
    padding: 4,
    borderRadius: 999,
  },
  highlight: {
    position: "absolute",
    start: 4,
    top: 4,
    width: slot,
    height: slot,
    borderRadius: slot / 2,
    boxShadow: shadow.control,
  },
  segment: {
    width: slot,
    height: slot,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: slot / 2,
  },
  wall: { gap: spacing.xl },
  shelf: { gap: spacing.md },
  line: { flexDirection: "row", gap: spacing.md },
  poster: { borderCurve: "continuous", borderRadius: 26, overflow: "hidden" },
  grow: { flexGrow: 1 },
  broad: { minHeight: 172, justifyContent: "center" },
  art: { height: artHeight },
  object: { position: "absolute", transformOrigin: "bottom" },
  name: { lineHeight: 24 },
  broadCopy: { width: "48%", padding: spacing.lg, paddingEnd: 0, gap: spacing.xs },
  tallCopy: { padding: spacing.lg, paddingTop: spacing.md, gap: spacing.xs, flexGrow: 1 },
  today: { marginTop: "auto", paddingTop: spacing.xs },
  icons: { flexDirection: "row", flexWrap: "wrap", margin: -spacing.sm },
  icon: { gap: spacing.sm },
  square: { aspectRatio: 1 },
  iconName: { textAlign: "center" },
});
