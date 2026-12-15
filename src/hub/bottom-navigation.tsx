import { useState, type ComponentProps } from "react";
import { StyleSheet, Text, View, useWindowDimensions } from "react-native";
import type { Tabs } from "expo-router";
import { fonts, layout, shadow, spacing, typography } from "./design";
import { SymbolIcon } from "./symbols";
import { SlidingHighlight, Touch } from "./motion";
import { useColors } from "./theme";

const dockMaxWidth = 358;
const dockPadding = 6;
const dockBorder = 1;

export const routes = [
  ["index", "Home", "home"],
  ["apps", "Apps", "apps"],
  ["insights", "Insights", "insights"],
  ["settings", "Settings", "settings"],
] as const;

type BarProps = Parameters<
  NonNullable<ComponentProps<typeof Tabs>["tabBar"]>
>[0];

/**
 * A floating dock rather than a wall-to-wall bar. It detaches from the screen
 * edge into one soft surface, so the page keeps its air and the active tab
 * travels in a single capsule. On wide screens the same idea becomes a rail.
 */
export function BottomNavigation({
  state,
  insets,
  emitter,
  navigateToTab,
  wide = false,
}: BarProps & { wide?: boolean }) {
  const c = useColors();
  // Derive the track on the first frame, including when the rail becomes a dock.
  const { width } = useWindowDimensions();
  const paddingLeft = Math.max(insets.left, spacing.lg);
  const paddingRight = Math.max(insets.right, spacing.lg);
  const dockWidth = Math.min(dockMaxWidth, width - paddingLeft - paddingRight);
  const slot = (dockWidth - 2 * (dockPadding + dockBorder)) / state.routes.length;
  const capsule = Math.max(0, slot - 4);
  const [railHeight, setRailHeight] = useState(0);

  function press(key: string, active: boolean) {
    const event = emitter.emit({
      type: "tabPress",
      target: key,
      canPreventDefault: true,
    });
    if (!event.defaultPrevented && !active) navigateToTab(key);
  }

  if (wide)
    return (
      <View
        style={[
          styles.rail,
          {
            backgroundColor: c.surface,
            borderColor: c.border,
            paddingTop: Math.max(insets.top, spacing.xxl),
          },
        ]}
      >
        <View style={styles.brand}>
          <View style={[styles.brandMark, { backgroundColor: c.accent }]} />
          <Text style={[styles.brandName, { color: c.fg }]}>
            Productivity Hub
          </Text>
        </View>
        <View
          accessibilityRole="tablist"
          style={styles.railTrack}
        >
          {railHeight > 0 && (
            <SlidingHighlight
              index={state.index}
              slot={railHeight + spacing.xs}
              vertical
              testID="bottom-tab-highlight"
              style={[
                styles.railHighlight,
                {
                  width: "100%",
                  start: 0,
                  height: railHeight,
                  backgroundColor: c.wash,
                  borderColor: c.border,
                },
              ]}
            />
          )}
          {state.routes.map((route, index) => {
            const entry = routes.find(([name]) => name === route.name);
            if (!entry) return null;
            const active = state.index === index;
            const color = active ? c.accent : c.muted;
            return (
              <Touch
                key={route.key}
                accessibilityRole="tab"
                accessibilityLabel={entry[1]}
                accessibilityState={{ selected: active }}
                aria-selected={active}
                onPress={() => press(route.key, active)}
                onLongPress={() =>
                  emitter.emit({ type: "tabLongPress", target: route.key })
                }
                feedback
                onLayout={
                  index === 0
                    ? (e) => setRailHeight(e.nativeEvent.layout.height)
                    : undefined
                }
                style={styles.railTab}
              >
                <SymbolIcon name={entry[2]} size={20} color={color} />
                <Text
                  style={[
                    styles.railLabel,
                    {
                      color,
                      fontFamily: active ? fonts.semibold : fonts.medium,
                    },
                  ]}
                >
                  {entry[1]}
                </Text>
              </Touch>
            );
          })}
        </View>
        <View style={[styles.railFoot, { borderTopColor: c.border }]}>
          <View style={[styles.railFootDot, { backgroundColor: c.success }]} />
          <Text style={[typography.caption, { color: c.muted, flex: 1 }]}>
            Offline by design
          </Text>
        </View>
      </View>
    );

  return (
    <View
      style={[
        styles.dockArea,
        {
          backgroundColor: c.bg,
          paddingLeft,
          paddingRight,
          paddingBottom: Math.max(insets.bottom, spacing.lg),
        },
      ]}
    >
      <View
        style={[
          styles.dock,
          {
            backgroundColor: c.surface,
            borderColor: c.border,
            boxShadow: c.dark ? shadow.floatingDark : shadow.floating,
          },
        ]}
      >
        <View accessibilityRole="tablist" style={styles.track}>
          {slot > 0 && (
            <SlidingHighlight
              index={state.index}
              slot={slot}
              testID="bottom-tab-highlight"
              style={[
                styles.highlight,
                {
                  start: (slot - capsule) / 2,
                  width: capsule,
                  backgroundColor: c.wash,
                },
              ]}
            />
          )}
          {state.routes.map((route, index) => {
            const entry = routes.find(([name]) => name === route.name);
            if (!entry) return null;
            const active = state.index === index;
            const color = active ? c.accent : c.muted;
            return (
              <Touch
                key={route.key}
                accessibilityRole="tab"
                accessibilityLabel={entry[1]}
                accessibilityState={{ selected: active }}
                aria-selected={active}
                onPress={() => press(route.key, active)}
                onLongPress={() =>
                  emitter.emit({ type: "tabLongPress", target: route.key })
                }
                feedback
                style={styles.tab}
              >
                <SymbolIcon
                  name={
                    active && entry[2] === "home"
                      ? "homeFilled"
                      : active && entry[2] === "settings"
                        ? "settingsFilled"
                        : entry[2]
                  }
                  size={20}
                  color={color}
                />
                <Text
                  numberOfLines={1}
                  maxFontSizeMultiplier={1.3}
                  adjustsFontSizeToFit
                  style={[
                    styles.label,
                    {
                      color,
                      fontFamily: active ? fonts.semibold : fonts.medium,
                    },
                  ]}
                >
                  {entry[1]}
                </Text>
              </Touch>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  rail: {
    width: 232,
    borderEndWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.lg,
  },
  brand: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm + 2,
    marginHorizontal: spacing.sm,
    marginBottom: spacing.xl,
  },
  brandMark: { width: 13, height: 13, borderRadius: 4 },
  brandName: {
    flex: 1,
    fontSize: 15,
    lineHeight: 20,
    fontFamily: fonts.bold,
    letterSpacing: -0.4,
  },
  railTrack: { gap: spacing.xs, flex: 1 },
  railHighlight: {
    position: "absolute",
    top: 0,
    start: 0,
    borderRadius: layout.controlRadius,
    borderWidth: StyleSheet.hairlineWidth,
  },
  railTab: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    minHeight: 48,
    paddingHorizontal: spacing.md,
    borderRadius: layout.controlRadius,
  },
  railLabel: { ...typography.body, flex: 1 },
  railFoot: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: spacing.md,
    paddingHorizontal: spacing.sm,
    marginTop: spacing.lg,
  },
  railFootDot: { width: 6, height: 6, borderRadius: 3 },
  dockArea: { paddingTop: spacing.sm, alignItems: "center" },
  dock: {
    width: "100%",
    maxWidth: dockMaxWidth,
    padding: dockPadding,
    borderWidth: dockBorder,
    borderRadius: 999,
  },
  track: { flexDirection: "row", width: "100%" },
  highlight: {
    position: "absolute",
    top: 0,
    bottom: 0,
    borderRadius: 999,
  },
  tab: {
    flex: 1,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
    borderRadius: 999,
  },
  label: {
    ...typography.eyebrow,
    textAlign: "center",
  },
});
