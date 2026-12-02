import { useState, type ComponentProps } from "react";
import { StyleSheet, Text, View } from "react-native";
import type { Tabs } from "expo-router";
import { layout, spacing, typography } from "./design";
import { Icon } from "./icons";
import { SlidingHighlight, Touch } from "./motion";
import { useColors } from "./theme";

export const routes = [
  ["index", "Home", "home"],
  ["apps", "Apps", "apps"],
  ["insights", "Insights", "insights"],
  ["settings", "Settings", "settings"],
] as const;

type BarProps = Parameters<
  NonNullable<ComponentProps<typeof Tabs>["tabBar"]>
>[0];

export function BottomNavigation({
  state,
  insets,
  emitter,
  navigateToTab,
  wide = false,
}: BarProps & { wide?: boolean }) {
  const c = useColors();
  const [width, setWidth] = useState(0);
  const slot = width / state.routes.length;
  const [railHeight, setRailHeight] = useState(0);
  return (
    <View
      style={wide ? [styles.rail, { backgroundColor: c.surface, borderColor: c.border,
        paddingTop: Math.max(insets.top, spacing.xxl) }] : {
        backgroundColor: c.bg,
        paddingLeft: insets.left + 12,
        paddingRight: insets.right + 12,
        paddingBottom: Math.max(insets.bottom, 8),
        paddingTop: 5,
      }}
    >
      {wide && (
        <View style={styles.brand}>
          <View style={[styles.brandMark, { backgroundColor: c.wash }]}>
            <Icon name="apps" size={20} color={c.accent} />
          </View>
          <Text style={[styles.brandName, { color: c.fg }]}>Productivity Hub</Text>
        </View>
      )}
      <View
        style={!wide && [
          styles.bar,
          { backgroundColor: c.surface, borderColor: c.border },
        ]}
      >
        <View
          accessibilityRole="tablist"
          style={wide ? styles.railTrack : styles.track}
          onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        >
          {(wide ? railHeight > 0 : slot > 0) && (
            <SlidingHighlight
              index={state.index}
              slot={wide ? railHeight + spacing.xs : slot}
              vertical={wide}
              testID="bottom-tab-highlight"
              style={[
                wide ? styles.railHighlight : styles.highlight,
                { width: wide ? "100%" : Math.max(0, slot - 4),
                  height: wide ? railHeight : undefined, backgroundColor: c.wash },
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
                onPress={() => {
                  const event = emitter.emit({
                    type: "tabPress",
                    target: route.key,
                    canPreventDefault: true,
                  });
                  if (!event.defaultPrevented && !active)
                    navigateToTab(route.key);
                }}
                onLongPress={() =>
                  emitter.emit({ type: "tabLongPress", target: route.key })
                }
                feedback
                onLayout={wide && index === 0 ? (e) => setRailHeight(e.nativeEvent.layout.height) : undefined}
                style={wide ? styles.railTab : styles.tab}
              >
                <Icon name={entry[2]} size={21} color={color} />
                <Text
                  style={[
                    wide ? styles.railLabel : styles.label,
                    { color, fontWeight: active ? "700" : "500" },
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
  rail: { width: 204, borderEndWidth: 1, paddingHorizontal: spacing.md },
  brand: { flexDirection: "row", alignItems: "center", gap: spacing.sm,
    marginHorizontal: spacing.xs, marginBottom: spacing.xl },
  brandMark: { width: 36, height: 36, borderRadius: layout.controlRadius,
    alignItems: "center", justifyContent: "center" },
  brandName: { flex: 1, ...typography.body, fontWeight: "700", letterSpacing: -0.45 },
  railTrack: { gap: spacing.xs },
  railHighlight: { position: "absolute", top: 0, start: 0, borderRadius: layout.controlRadius },
  railTab: { flexDirection: "row", alignItems: "center", gap: spacing.md, minHeight: 48,
    paddingHorizontal: spacing.md, borderRadius: layout.controlRadius },
  railLabel: { ...typography.body, flex: 1 },
  bar: {
    borderRadius: layout.radius,
    borderWidth: 1,
    padding: 4,
    maxWidth: 580,
    width: "100%",
    alignSelf: "center",
  },
  track: { flexDirection: "row" },
  highlight: {
    position: "absolute",
    start: 2,
    top: 0,
    bottom: 0,
    borderRadius: 14,
  },
  tab: {
    flex: 1,
    minHeight: 52,
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
    paddingVertical: 5,
    borderRadius: 14,
  },
  label: { fontSize: 12, textAlign: "center" },
});
