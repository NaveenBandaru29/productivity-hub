import React from "react";
import { Linking, Platform, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { allowExactAlarms, useExactAlarms } from "../../src/hub/exact-alarms";
import { formatTime } from "../../src/hub/format-time";
import { exportBackup, importBackup } from "../../src/hub/settings-backup";
import {
  SettingsGroup,
  SettingsPage,
  SettingsRow,
} from "../../src/hub/settings-ui";
import { settings, useHub } from "../../src/hub/storage";
import { spacing, typography } from "../../src/hub/design";
import Constants from "expo-constants";
import { useColors } from "../../src/hub/ui";

const themeLabels = { light: "Light", dark: "Dark", system: "System" } as const;

export default function Settings() {
  const rows = useHub((state) => state.rows);
  const { appearance, morning, timeFormat } = settings(rows);
  const c = useColors();
  const exactAlarms = useExactAlarms();

  return (
    <SettingsPage title="Settings">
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
        {exactAlarms === false && (
          <SettingsRow
            title="On-time reminders"
            icon="clock"
            value="Off"
            onPress={allowExactAlarms}
          />
        )}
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
  privacy: {
    gap: spacing.xs,
    alignItems: "center",
    paddingHorizontal: spacing.lg,
  },
});
