import React from "react";
import { Linking, Platform, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { formatTime } from "../../src/hub/format-time";
import { exportBackup, importBackup } from "../../src/hub/settings-backup";
import {
  SettingsGroup,
  SettingsPage,
  SettingsRow,
} from "../../src/hub/settings-ui";
import { settings, useHub } from "../../src/hub/storage";
import {
  defaultAccent,
  layout,
  spacing,
  typography,
} from "../../src/hub/design";
import { SymbolIcon } from "../../src/hub/symbols";
import Constants from "expo-constants";
import { Touch } from "../../src/hub/motion";
import { useColors } from "../../src/hub/ui";

const themeLabels = { light: "Light", dark: "Dark", system: "System" } as const;

export default function Settings() {
  const rows = useHub((state) => state.rows);
  const { appearance, morning, timeFormat } = settings(rows);
  const c = useColors();
  const standard = appearance.accent === defaultAccent;

  return (
    <SettingsPage title="Settings">
      <Touch
        accessibilityRole="button"
        accessibilityLabel={
          "Appearance, " + themeLabels[appearance.mode] + " theme"
        }
        onPress={() => router.push("/settings/appearance")}
        style={[
          styles.hero,
          {
            backgroundColor: c.surface,
            borderColor: c.border,
          },
        ]}
      >
        <View
          style={[
            styles.swatch,
            {
              backgroundColor: standard
                ? c.dark
                  ? c.wash
                  : "#2B313A"
                : c.accentFill,
            },
          ]}
        >
          <SymbolIcon
            name={
              appearance.mode === "dark"
                ? "moon"
                : appearance.mode === "light"
                  ? "sun"
                  : "system"
            }
            size={20}
            color={standard ? (c.dark ? c.accent : "#FFFFFF") : c.onAccent}
          />
        </View>
        <View style={styles.grow}>
          <Text style={[typography.eyebrow, styles.kicker, { color: c.muted }]}>
            Your workspace
          </Text>
          <Text style={[typography.subheading, { color: c.fg }]}>
            {themeLabels[appearance.mode]} theme
          </Text>
          <Text style={[typography.caption, { color: c.muted }]}>
            Accent colour, theme and background preview
          </Text>
        </View>
        <SymbolIcon name="next" size={20} color={c.muted} />
      </Touch>

      <SettingsGroup title="General">
        <SettingsRow
          title="Home dashboard"
          icon="dashboard"
          onPress={() => router.push("/settings/dashboard")}
        />
      </SettingsGroup>
      <SettingsGroup title="Preferences">
        <SettingsRow
          title="Appearance"
          icon="palette"
          value={themeLabels[appearance.mode]}
          onPress={() => router.push("/settings/appearance")}
        />
        <SettingsRow
          title="Time format"
          icon="clock"
          value={timeFormat}
          onPress={() => router.push("/settings/time-format")}
        />
      </SettingsGroup>
      <SettingsGroup title="Notifications">
        <SettingsRow
          title="All-day reminder time"
          icon="bell"
          numeric
          value={formatTime(morning, timeFormat)}
          onPress={() => router.push("/settings/reminder-time")}
        />
        {Platform.OS !== "web" && (
          <SettingsRow
            title="Open device settings"
            icon="system"
            onPress={() => Linking.openSettings()}
          />
        )}
      </SettingsGroup>
      <SettingsGroup title="Data & privacy">
        <SettingsRow
          title="Export backup"
          icon="download"
          onPress={() => exportBackup(rows)}
        />
        <SettingsRow
          title="Restore and merge"
          icon="upload"
          onPress={importBackup}
        />
      </SettingsGroup>
      <View style={styles.privacy}>
        <Text
          style={[typography.caption, { color: c.muted, textAlign: "center" }]}
        >
          Data stays on this device unless you export a backup.
        </Text>
        <Text style={[typography.caption, { color: c.muted }]}>
          Productivity Hub · Version {Constants.expoConfig?.version ?? "1.0.0"}
        </Text>
      </View>
    </SettingsPage>
  );
}
const styles = StyleSheet.create({
  hero: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: layout.radius,
    borderWidth: 1,
  },
  swatch: {
    width: 44,
    height: 44,
    borderRadius: layout.controlRadius,
    alignItems: "center",
    justifyContent: "center",
  },
  kicker: { textTransform: "uppercase" },
  grow: { flex: 1, minWidth: 0 },
  privacy: {
    gap: spacing.xs,
    alignItems: "center",
    paddingHorizontal: spacing.lg,
  },
});
