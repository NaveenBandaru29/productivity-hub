import React from "react";
import { Linking, Platform } from "react-native";
import { router } from "expo-router";
import { formatTime } from "../../src/hub/format-time";
import { exportBackup, importBackup } from "../../src/hub/settings-backup";
import { SettingsGroup, SettingsPage, SettingsRow } from "../../src/hub/settings-ui";
import { settings, useHub } from "../../src/hub/storage";

const themeLabels = { light: "Light", dark: "Dark", system: "System" } as const;

export default function Settings() {
  const rows = useHub((state) => state.rows);
  const { appearance, morning, timeFormat } = settings(rows);

  return (
    <SettingsPage title="Settings">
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
        <SettingsRow title="Export backup" icon="download" onPress={() => exportBackup(rows)} />
        <SettingsRow title="Restore and merge" icon="upload" onPress={importBackup} />
      </SettingsGroup>
    </SettingsPage>
  );
}
