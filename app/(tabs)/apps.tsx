import { router } from "expo-router";
import { StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { modules } from "../../src/hub/registry";
import { IconTile, Page, Label, run, useColors } from "../../src/hub/ui";
import { Reveal, SlidingHighlight, Touch } from "../../src/hub/motion";
import { Icon } from "../../src/hub/icons";
import { layout, spacing, typography } from "../../src/hub/design";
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
    <View role="group" accessibilityLabel="App layout"
      style={[styles.switcher, { backgroundColor: c.surface, borderColor: c.border }]}>
      <SlidingHighlight index={selected === "grid" ? 1 : 0} slot={slot}
        style={[styles.highlight, { backgroundColor: c.wash }]} />
      {layouts.map(({ view, label, icon }) => (
        <Touch key={view} feedback accessibilityRole="button" accessibilityLabel={label}
          aria-pressed={view === selected} accessibilityState={{ selected: view === selected }}
          onPress={() => run(() => setSetting({ key: "appsLayout", view }))}
          style={styles.segment}>
          <Icon name={icon} size={19} color={view === selected ? c.accent : c.muted} />
        </Touch>
      ))}
    </View>
  );
}

export default function Apps() {
  const c = useColors();
  const { width, fontScale } = useWindowDimensions();
  const wide = width / fontScale >= layout.tablet;
  const view = useHub((s) => settings(s.rows).appsLayout);
  const grid = view === "grid";
  return (
    <Page title="Apps" headerAction={<LayoutSwitch selected={view} />}>
      <Reveal key={view} exit={false} style={[styles.collection, grid ? styles.gridCollection : !wide && styles.stack]}>
        {modules.map((m) => (
          <Touch key={m.id} accessibilityRole="button" accessibilityLabel={m.name}
            onPress={() => router.push(m.entry)}
            style={grid ? styles.gridItem : [styles.card, wide && styles.wideCard,
            { backgroundColor: c.surface, borderColor: c.border }]}>
            <IconTile icon={m.icon} size={grid ? 56 : 48} />
            <View style={grid ? styles.gridText : styles.cardText}>
              {!grid && <Label small>{m.category}</Label>}
              <Text style={[grid ? styles.gridTitle : styles.cardTitle, { color: c.fg }]}>
                {m.name}
              </Text>
              {!grid && <Label small>{m.description}</Label>}
            </View>
            {!grid && <Icon name="next" size={18} color={c.muted} />}
          </Touch>
        ))}
      </Reveal>
    </Page>
  );
}

const styles = StyleSheet.create({
  switcher: { flexDirection: "row", padding: 3, borderWidth: 1, borderRadius: layout.controlRadius },
  highlight: { position: "absolute", start: 3, top: 3, bottom: 3, width: slot, borderRadius: 8 },
  segment: { width: slot, height: slot, alignItems: "center", justifyContent: "center", borderRadius: 8 },
  collection: { flexDirection: "row", flexWrap: "wrap", gap: spacing.lg },
  gridCollection: { gap: spacing.sm },
  stack: { flexDirection: "column" },
  card: {
    minHeight: 112, padding: spacing.lg, borderRadius: layout.radius, borderWidth: 1,
    flexDirection: "row", gap: spacing.md, alignItems: "center",
  },
  wideCard: { flexGrow: 1, flexBasis: "42%" },
  cardText: { flex: 1, minWidth: 0, gap: 2 },
  cardTitle: typography.section,
  gridItem: {
    width: 80,
    maxWidth: "46%",
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xs,
    alignItems: "center",
  },
  gridText: { alignSelf: "stretch", minWidth: 0 },
  gridTitle: {
    ...typography.caption,
    textAlign: "center",
    fontWeight: "600",
  },
});
