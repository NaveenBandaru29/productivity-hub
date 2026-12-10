import React from "react";
import {
  Linking,
  Platform,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router } from "expo-router";
import { formatTime } from "../../src/hub/format-time";
import { exportBackup, importBackup } from "../../src/hub/settings-backup";
import { SettingsGroup, SettingsPage, SettingsRow } from "../../src/hub/settings-ui";
import { settings, useHub } from "../../src/hub/storage";
import { layout, shadow, spacing, typography } from "../../src/hub/design";
import { Icon } from "../../src/hub/icons";
import { Touch } from "../../src/hub/motion";
import { IconTile, useColors } from "../../src/hub/ui";

const themeLabels = { light: "Light", dark: "Dark", system: "System" } as const;

export default function Settings() {
  const rows = useHub((state) => state.rows);
  const { appearance, morning, timeFormat } = settings(rows);
  const c = useColors();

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
            boxShadow: shadow.card,
          },
        ]}
      >
        <View
          style={[
            styles.swatch,
            { backgroundColor: appearance.accent, borderColor: c.border },
          ]}
        >
          <Icon
            name={
              appearance.mode === "dark"
                ? "dark"
                : appearance.mode === "light"
                  ? "light"
                  : "system"
            }
            size={20}
            color="#FFFFFF"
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
        <View
          style={[styles.chevron, { backgroundColor: c.bg, borderColor: c.border }]}
        >
          <Icon name="next" size={15} color={c.muted} />
        </View>
      </Touch>

      <SettingsGroup title="General">
        <SettingsRow
          title="Home dashboard"
          icon="cards"
          chevron
          onPress={() => router.push("/settings/dashboard")}
        />
      </SettingsGroup>
      <SettingsGroup title="Preferences">
        <SettingsRow
          title="Appearance"
          icon="palette"
          value={themeLabels[appearance.mode]}
          chevron
          onPress={() => router.push("/settings/appearance")}
        />
        <SettingsRow
          title="Time format"
          icon="time"
          value={timeFormat}
          chevron
          onPress={() => router.push("/settings/time-format")}
        />
      </SettingsGroup>
      <SettingsGroup title="Notifications">
        <SettingsRow
          title="All-day reminder time"
          icon="bell"
          value={formatTime(morning, timeFormat)}
          chevron
          onPress={() => router.push("/settings/reminder-time")}
        />
        {Platform.OS !== "web" && (
          <SettingsRow
            title="Open device settings"
            icon="system"
            chevron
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
      <View
        style={[
          styles.privacy,
          { backgroundColor: c.surface, borderColor: c.border },
        ]}
      >
        <IconTile icon="note" size={34} />
        <View style={styles.grow}>
          <Text style={[typography.bodyStrong, { color: c.fg }]}>
            Your data is yours
          </Text>
          <Text style={[typography.caption, { color: c.muted }]}>
            Everything you write stays on this device. Backups are yours to
            keep.
          </Text>
        </View>
      </View>
      <Text
        style={[
          typography.caption,
          { color: c.muted, textAlign: "center", paddingTop: spacing.sm },
        ]}
      >
        Productivity Hub · Version 1.0
      </Text>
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
    borderWidth: StyleSheet.hairlineWidth,
  },
  swatch: {
    width: 54,
    height: 54,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
  },
  kicker: { textTransform: "uppercase", marginBottom: 2 },
  grow: { flex: 1, minWidth: 0, gap: 2 },
  chevron: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
  },
  privacy: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: layout.radius,
    borderWidth: StyleSheet.hairlineWidth,
  },
});
