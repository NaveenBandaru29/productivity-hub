import { ActionSheet, SheetField } from "./action-sheet";
import React, { useState } from "react";
import { StyleSheet, Text, View, useWindowDimensions } from "react-native";
import type { Setting } from "./backup";
import { accentColors, accentTone, contrast } from "./accent";
import { defaultAccent, layout, palette, spacing, typography } from "./design";
import { StateIcon, Touch } from "./motion";
import { SettingsCard } from "./settings-ui";
import { SymbolIcon } from "./symbols";
import { setSetting } from "./storage";
import { Btn, run, useColors } from "./ui";

type Appearance = Extract<Setting, { key: "appearance" }>;
const modes = [
  ["light", "Light", "sun"],
  ["dark", "Dark", "moon"],
  ["system", "System", "system"],
] as const;
const presets = [
  ["Evergreen", defaultAccent],
  ["Blue", "#1D4E89"],
  ["Sage", palette.light.success],
  ["Earth", palette.light.tertiary],
  ["Crimson", palette.light.danger],
  ["Slate", "#2B313A"],
] as const;
const classics = [
  ["Cobalt", "#205593"],
  ["Forest", "#316C56"],
  ["Indigo", "#5856D6"],
  ["Plum", "#85496A"],
  ["Terracotta", "#B75234"],
  ["Gold", "#E9B942"],
  ["Graphite", "#6E6E73"],
] as const;
const swatches = [...presets, ...classics];

function Preview({
  mode,
  accent,
}: {
  mode: Appearance["mode"];
  accent: string;
}) {
  const split = mode === "system";
  return (
    <View
      style={[
        styles.preview,
        { borderColor: palette[mode === "dark" ? "dark" : "light"].border },
      ]}
    >
      {(split ? [false, true] : [mode === "dark"]).map((dark) => {
        const ink = accentColors(accent, dark);
        return (
          <View
            key={String(dark)}
            style={[
              styles.mini,
              { backgroundColor: ink.bg, padding: split ? 4 : 6 },
            ]}
          >
            <View
              style={{
                height: 6,
                borderRadius: 3,
                width: split ? "100%" : "50%",
                backgroundColor: ink.accent,
              }}
            />
            <View
              style={{
                height: 16,
                borderRadius: 8,
                backgroundColor: ink.surface,
                borderWidth: split ? 0 : 1,
                borderColor: ink.border,
              }}
            />
            {!split && (
              <View
                style={{
                  height: 12,
                  width: "75%",
                  borderRadius: 6,
                  backgroundColor: dark ? ink.wash : ink.track,
                }}
              />
            )}
          </View>
        );
      })}
    </View>
  );
}

function SwatchRow({
  items,
  current,
  choose,
}: {
  items: readonly (readonly [string, string])[];
  current: string;
  choose: (hex: string) => void;
}) {
  const c = useColors();
  return (
    <View style={styles.swatches}>
      {items.map(([name, hex]) => {
        const active = current === hex;
        const fill = accentTone(hex, c.dark);
        return (
          <Touch
            key={hex}
            accessibilityRole="radio"
            tooltip
            accessibilityLabel={name + " accent"}
            accessibilityState={{ checked: active }}
            feedback
            onPress={() => choose(hex)}
            style={[
              styles.swatch,
              { borderColor: active ? c.accent : "transparent" },
            ]}
          >
            <View
              style={[
                styles.disc,
                {
                  backgroundColor: fill,
                  borderColor:
                    contrast(fill, c.surface) < 1.5 ? c.outline : "transparent",
                },
              ]}
            >
              <StateIcon active={active}>
                <SymbolIcon
                  name="check"
                  size={16}
                  color={
                    contrast(fill, "#FFFFFF") >= 4.5 ? "#FFFFFF" : "#000000"
                  }
                />
              </StateIcon>
            </View>
          </Touch>
        );
      })}
    </View>
  );
}

export function AppearancePanel({ appearance }: { appearance: Appearance }) {
  const c = useColors();
  const { width, fontScale } = useWindowDimensions();
  const stacked = width / fontScale < 310;
  const current = appearance.accent.toUpperCase();
  const preset = swatches.find(([, hex]) => hex === current);
  const [editing, setEditing] = useState(false);
  const [custom, setCustom] = useState(current);
  const valid = /^#[a-f\d]{6}$/i.test(custom);
  function choose(accent: string) {
    run(async () => {
      await setSetting({ ...appearance, accent });
      setEditing(false);
    });
  }
  return (
    <>
      <SettingsCard title="App theme">
        <View
          accessibilityRole="radiogroup"
          accessibilityLabel="App theme"
          style={{ flexDirection: stacked ? "column" : "row", gap: spacing.sm }}
        >
          {modes.map(([mode, label, icon]) => {
            const active = appearance.mode === mode;
            return (
              <Touch
                key={mode}
                feedback
                accessibilityRole="radio"
                accessibilityLabel={label + " theme"}
                accessibilityState={{ checked: active }}
                onPress={() => run(() => setSetting({ ...appearance, mode }))}
                style={[
                  styles.mode,
                  stacked ? styles.stacked : { flex: 1 },
                  {
                    backgroundColor: c.wash,
                    borderColor: active ? c.accent : c.border,
                    borderWidth: active ? 2 : 1,
                    paddingHorizontal: active ? 7 : 8,
                    paddingVertical: active ? 8 : 9,
                  },
                ]}
              >
                <View style={stacked ? { width: 80 } : { width: "100%" }}>
                  <Preview mode={mode} accent={current} />
                </View>
                <View style={styles.modeLabel}>
                  <SymbolIcon
                    name={icon}
                    size={14}
                    color={active ? c.accent : c.fg}
                  />
                  <Text
                    style={[
                      typography.label,
                      { color: active ? c.accent : c.fg },
                    ]}
                  >
                    {label}
                  </Text>
                </View>
              </Touch>
            );
          })}
        </View>
      </SettingsCard>
      <SettingsCard>
        <View style={styles.heading}>
          <View style={{ flex: 1 }}>
            <Text
              accessibilityRole="header"
              style={[typography.subheading, { color: c.fg }]}
            >
              Accent colour
            </Text>
            <View style={styles.name}>
              {!presets.some(([, hex]) => hex === current) && (
                <View
                  style={{
                    width: 12,
                    height: 12,
                    borderRadius: 6,
                    borderWidth: 1,
                    borderColor: c.outline,
                    backgroundColor: current,
                  }}
                />
              )}
              <Text style={[typography.caption, { color: c.muted }]}>
                {preset?.[0] ?? current}
              </Text>
            </View>
          </View>
          <Touch
            accessibilityRole="button"
            tooltip
            accessibilityLabel="Custom accent color"
            accessibilityState={{ expanded: editing }}
            feedback
            onPress={() => {
              setCustom(current);
              setEditing(!editing);
            }}
            style={[styles.edit, editing && { backgroundColor: c.wash }]}
          >
            <SymbolIcon
              name="edit"
              size={18}
              color={editing ? c.accent : c.muted}
            />
          </Touch>
        </View>
        <View
          accessibilityRole="radiogroup"
          accessibilityLabel="Accent color"
          style={{ gap: spacing.md }}
        >
          <SwatchRow items={presets} current={current} choose={choose} />
        </View>
        {editing && (
          <ActionSheet
            title="Custom accent color"
            closeLabel="Close custom colors"
            onClose={() => setEditing(false)}
          >
            <View
              accessibilityRole="radiogroup"
              accessibilityLabel="More colours"
            >
              <SwatchRow items={classics} current={current} choose={choose} />
            </View>
            <SheetField
              label="Custom accent (#RRGGBB)"
              value={custom}
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={7}
              onChangeText={setCustom}
              onSubmitEditing={() => {
                if (valid) choose(custom.toUpperCase());
              }}
            />
            {!valid && (
              <Text
                accessibilityLiveRegion="polite"
                style={[typography.caption, { color: c.danger }]}
              >
                Use # followed by six hex digits, for example #316C56.
              </Text>
            )}
            <Btn
              title="Apply color"
              primary
              icon="check"
              disabled={!valid}
              onPress={() => choose(custom.toUpperCase())}
            />
          </ActionSheet>
        )}
      </SettingsCard>
    </>
  );
}
const styles = StyleSheet.create({
  mode: {
    minWidth: 0,
    alignItems: "center",
    gap: spacing.sm,
    borderRadius: layout.radius,
  },
  stacked: { flexDirection: "row", gap: spacing.lg },
  preview: {
    height: 80,
    borderRadius: layout.controlRadius,
    borderWidth: 1,
    overflow: "hidden",
    flexDirection: "row",
  },
  mini: { flex: 1, gap: spacing.xs },
  modeLabel: {
    flexDirection: "row",
    gap: spacing.xs,
    alignItems: "center",
    justifyContent: "center",
    flexWrap: "wrap",
    flexShrink: 1,
  },
  heading: { flexDirection: "row", alignItems: "center" },
  name: { flexDirection: "row", alignItems: "center", gap: 6 },
  edit: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    marginEnd: -13,
    marginVertical: -3,
  },
  swatches: { flexDirection: "row", flexWrap: "wrap", gap: 4, margin: -4 },
  swatch: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  disc: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
