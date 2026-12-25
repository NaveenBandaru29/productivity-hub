import React from "react";
import { Linking, Platform, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { allowExactAlarms, useExactAlarms } from "../../src/hub/exact-alarms";
import { formatTime, timeFormats } from "../../src/hub/format-time";
import { exportBackup, importBackup } from "../../src/hub/settings-backup";
import {
  SettingsChoice,
  SettingsList,
  SettingsPage,
  SettingsRow,
} from "../../src/hub/settings-ui";
import { setSetting, settings, useHub } from "../../src/hub/storage";
import { spacing, typography } from "../../src/hub/design";
import Constants from "expo-constants";
import { useColors } from "../../src/hub/ui";

const themes = [
  { value: "light", label: "Light", name: "Light theme" },
  { value: "dark", label: "Dark", name: "Dark theme" },
  { value: "system", label: "System", name: "System theme" },
] as const;
const clocks = timeFormats.map((format) => ({ value: format, label: format, name: format }));

export default function Settings() {
  const rows = useHub((state) => state.rows);
  const { appearance, morning, timeFormat } = settings(rows);
  const c = useColors();
  const exactAlarms = useExactAlarms();

  return (
    <SettingsPage title="Settings">
      <View style={styles.lists}>
        <SettingsList title="Look">
          <SettingsChoice
            title="Theme"
            icon={appearance.mode === "light" ? "sun" : appearance.mode === "dark" ? "moon" : "system"}
            value={appearance.mode}
            options={themes}
            onChange={(mode) => setSetting({ ...appearance, mode })}
          />
          <SettingsRow
            plain
            title="Appearance"
            icon="palette"
            swatch={c.accentFill}
            value="Accent colour"
            onPress={() => router.push("/settings/appearance")}
          />
          <SettingsRow
            plain
            title="Home dashboard"
            icon="dashboard"
            onPress={() => router.push("/settings/dashboard")}
          />
        </SettingsList>
        <SettingsList title="Time and reminders">
          <SettingsChoice
            title="Time format"
            icon="clock"
            value={timeFormat}
            options={clocks}
            onChange={(format) => setSetting({ key: "timeFormat", format })}
          />
          <SettingsRow
            plain
            title="All-day reminder time"
            icon="bell"
            numeric
            value={formatTime(morning, timeFormat)}
            onPress={() => router.push("/settings/reminder-time")}
          />
          {exactAlarms === false && (
            <SettingsRow
              plain
              title="On-time reminders"
              icon="clock"
              value="Off"
              onPress={allowExactAlarms}
            />
          )}
          {Platform.OS !== "web" && (
            <SettingsRow
              plain
              title="Open device settings"
              icon="system"
              onPress={() => Linking.openSettings()}
            />
          )}
        </SettingsList>
        <SettingsList title="Your data">
          <SettingsRow
            plain
            opens={false}
            title="Export backup"
            icon="download"
            onPress={() => exportBackup(rows)}
          />
          <SettingsRow
            plain
            opens={false}
            title="Restore and merge"
            icon="upload"
            onPress={importBackup}
          />
          <Text style={[typography.caption, styles.privacy, { color: c.muted }]}>
            Data stays on this device unless you export a backup.
          </Text>
        </SettingsList>
        <Text style={[typography.caption, { color: c.muted }]}>
          Productivity Hub, version {Constants.expoConfig?.version ?? "1.0.0"}
        </Text>
      </View>
    </SettingsPage>
  );
}
const styles = StyleSheet.create({
  lists: { gap: spacing.xxl, paddingTop: spacing.sm },
  privacy: { paddingTop: spacing.lg },
});
