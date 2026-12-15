import { router } from "expo-router";
import { StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { modules, type HubModule } from "../../src/hub/registry";
import { Page, run, useColors } from "../../src/hub/ui";
import { Reveal, SlidingHighlight, Touch } from "../../src/hub/motion";
import { SymbolIcon } from "../../src/hub/symbols";
import { layout, shadow, spacing, typography } from "../../src/hub/design";
import { setSetting, settings, useHub } from "../../src/hub/storage";
import type { AppsLayout } from "../../src/hub/backup";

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
        {
          backgroundColor: c.dark ? c.surface : c.track,
          borderColor: c.border,
        },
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

function AppTile({ app, grid }: { app: HubModule; grid: boolean }) {
  const c = useColors();
  const size = grid ? 40 : 44;
  return (
    <Touch
      accessibilityRole="button"
      accessibilityLabel={app.name}
      accessibilityHint={app.description}
      onPress={() => router.push(app.entry)}
      style={[
        styles.tile,
        grid ? styles.gridTile : styles.row,
        { backgroundColor: c.surface, borderColor: c.border },
      ]}
    >
      <View
        style={[
          styles.icon,
          { width: size, height: size, backgroundColor: c.wash },
        ]}
      >
        <SymbolIcon
          name={app.icon}
          size={grid ? 20 : 22}
          color={c[app.iconTone ?? "accent"]}
        />
      </View>
      <View style={[styles.copy, !grid && styles.rowCopy]}>
        <Text style={[styles.category, { color: c.muted }]}>
          {app.category}
        </Text>
        <Text
          style={[
            grid ? typography.button : typography.subheading,
            { color: c.fg },
          ]}
        >
          {grid ? (app.shortName ?? app.name) : app.name}
        </Text>
        {!grid && (
          <Text style={[typography.caption, { color: c.muted }]}>
            {app.description}
          </Text>
        )}
      </View>
      {!grid && (
        <View style={styles.chevron}>
          <SymbolIcon name="next" size={20} color={c.muted} />
        </View>
      )}
    </Touch>
  );
}

export default function Apps() {
  const view = useHub((s) => settings(s.rows).appsLayout);
  const grid = view === "grid";
  const { width, fontScale } = useWindowDimensions();
  const wide = width / fontScale >= layout.tablet;
  const columns = grid
    ? wide
      ? 4
      : width / fontScale < 280
        ? 1
        : 2
    : wide
      ? 2
      : 1;
  return (
    <Page
      title="Apps"
      eyebrow="Library"
      description={`All ${modules.length} tools work offline, on this device.`}
      titleAction={<LayoutSwitch selected={view} />}
    >
      <Reveal key={view} exit={false} style={styles.library}>
        {modules.map(
          (app, index) =>
            index % columns === 0 && (
              <View key={app.id} style={styles.line}>
                {modules.slice(index, index + columns).map((item) => (
                  <AppTile key={item.id} app={item} grid={grid} />
                ))}
              </View>
            ),
        )}
      </Reveal>
    </Page>
  );
}

const styles = StyleSheet.create({
  switcher: {
    flexDirection: "row",
    padding: 4,
    borderWidth: 1,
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
  library: { gap: spacing.md },
  line: { flexDirection: "row", gap: spacing.md },
  tile: {
    flex: 1,
    minWidth: 0,
    borderRadius: layout.radius,
    borderWidth: 1,
    gap: spacing.md,
  },
  gridTile: { padding: spacing.md },
  row: { padding: spacing.lg, flexDirection: "row", alignItems: "flex-start" },
  icon: {
    borderRadius: layout.controlRadius,
    alignItems: "center",
    justifyContent: "center",
  },
  copy: { gap: 2, minWidth: 0 },
  rowCopy: { flex: 1 },
  category: { ...typography.eyebrow, textTransform: "uppercase" },
  chevron: { alignSelf: "center" },
});
