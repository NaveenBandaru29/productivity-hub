import { router } from "expo-router";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { modules } from "../../src/hub/registry";
import { IconTile, Page, run, useColors } from "../../src/hub/ui";
import { Reveal, SlidingHighlight, Touch } from "../../src/hub/motion";
import { Icon } from "../../src/hub/icons";
import { layout, shadow, spacing, typography } from "../../src/hub/design";
import { setSetting, settings, useHub } from "../../src/hub/storage";
import type { AppsLayout } from "../../src/hub/backup";

const layouts = [
  { view: "cards", label: "Card view", icon: "cards" },
  { view: "grid", label: "App grid view", icon: "apps" },
] as const;
const slot = layout.touchTarget;

function LayoutSwitch({ selected }: { selected: AppsLayout }) {
  const c = useColors();
  return (
    <View
      role="group"
      accessibilityLabel="App layout"
      style={[
        styles.switcher,
        { backgroundColor: c.surface, borderColor: c.border },
      ]}
    >
      <SlidingHighlight
        index={selected === "grid" ? 1 : 0}
        slot={slot}
        style={[styles.highlight, { backgroundColor: c.wash }]}
      />
      {layouts.map(({ view, label, icon }) => (
        <Touch
          key={view}
          feedback
          accessibilityRole="button"
          accessibilityLabel={label}
          aria-pressed={view === selected}
          accessibilityState={{ selected: view === selected }}
          onPress={() => run(() => setSetting({ key: "appsLayout", view }))}
          style={styles.segment}
        >
          <Icon
            name={icon}
            size={18}
            color={view === selected ? c.accent : c.muted}
          />
        </Touch>
      ))}
    </View>
  );
}

export default function Apps() {
  const c = useColors();
  const [measured, setMeasured] = useState(0);
  const view = useHub((s) => settings(s.rows).appsLayout);
  const grid = view === "grid";
  const columns = Math.max(2, Math.min(5, Math.floor((measured + 16) / 150)));
  const tileWidth = measured
    ? Math.floor((measured - spacing.md * (columns - 1)) / columns)
    : 88;
  return (
    <Page
      title="Apps"
      eyebrow="Library"
      description={`All ${modules.length} tools work offline, on this device.`}
      headerAction={<LayoutSwitch selected={view} />}
    >
      <View
        onLayout={(e) => setMeasured(e.nativeEvent.layout.width)}
        style={{ width: "100%" }}
      >
        <Reveal key={view} exit={false}>
          {grid ? (
            <View style={styles.grid}>
              {modules.map((m) => (
                <Touch
                  key={m.id}
                  accessibilityRole="button"
                  accessibilityLabel={m.name}
                  accessibilityHint={m.description}
                  onPress={() => router.push(m.entry)}
                  style={[
                    styles.gridItem,
                    {
                      width: tileWidth,
                      backgroundColor: c.surface,
                      borderColor: c.border,
                    },
                  ]}
                >
                  <IconTile icon={m.icon} size={48} />
                  <View style={styles.grow}>
                    <Text
                      numberOfLines={2}
                      style={[styles.gridTitle, { color: c.fg }]}
                    >
                      {m.name}
                    </Text>
                  </View>
                </Touch>
              ))}
            </View>
          ) : (
            <View
              style={[
                styles.library,
                { backgroundColor: c.surface, borderColor: c.border },
              ]}
            >
              {modules.map((m, index) => (
                <Touch
                  key={m.id}
                  accessibilityRole="button"
                  accessibilityLabel={m.name}
                  accessibilityHint={m.description}
                  onPress={() => router.push(m.entry)}
                  style={[
                    styles.row,
                    index > 0 && {
                      borderTopWidth: StyleSheet.hairlineWidth,
                      borderTopColor: c.border,
                    },
                  ]}
                >
                  <IconTile icon={m.icon} size={46} />
                  <View style={styles.rowText}>
                    <Text style={[styles.rowCategory, { color: c.accent }]}>
                      {m.category}
                    </Text>
                    <Text style={[styles.rowTitle, { color: c.fg }]}>
                      {m.name}
                    </Text>
                    <Text
                      numberOfLines={2}
                      style={[styles.rowDetail, { color: c.muted }]}
                    >
                      {m.description}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.chevron,
                      { backgroundColor: c.bg, borderColor: c.border },
                    ]}
                  >
                    <Icon name="next" size={15} color={c.muted} />
                  </View>
                </Touch>
              ))}
            </View>
          )}
        </Reveal>
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  switcher: {
    flexDirection: "row",
    padding: 3,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 15,
    boxShadow: shadow.card,
  },
  highlight: {
    position: "absolute",
    start: 3,
    top: 3,
    bottom: 3,
    width: slot,
    borderRadius: 12,
  },
  segment: {
    width: slot,
    height: slot,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
  },
  library: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: layout.radius,
    overflow: "hidden",
    boxShadow: shadow.card,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md + 2,
    minHeight: 96,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.md,
  },
  rowText: { flex: 1, minWidth: 0, maxWidth: 620, gap: 2 },
  rowCategory: {
    ...typography.eyebrow,
    textTransform: "uppercase",
  },
  rowTitle: { ...typography.section, fontSize: 18, lineHeight: 24 },
  rowDetail: typography.caption,
  chevron: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: spacing.md,
    rowGap: spacing.md,
  },
  gridItem: {
    alignItems: "flex-start",
    gap: spacing.md,
    padding: spacing.lg,
    minHeight: 118,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
  },
  grow: { flex: 1, minWidth: 0, width: "100%" },
  gridTitle: {
    ...typography.label,
    fontSize: 14,
    lineHeight: 19,
  },
});
