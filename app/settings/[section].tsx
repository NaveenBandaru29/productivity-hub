import React from "react";
import { Platform } from "react-native";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { AppearancePanel } from "../../src/hub/appearance";
import { formatTime, timeFormats } from "../../src/hub/format-time";
import { Picker } from "../../src/hub/picker";
import { DashboardSettings } from "../../src/hub/settings-dashboard";
import {
  SettingsCard,
  SettingsGroup,
  SettingsPage,
  SettingsRow,
} from "../../src/hub/settings-ui";
import { settings, setSetting, useHub } from "../../src/hub/storage";
import { Label, run } from "../../src/hub/ui";

function backToSettings() {
  if (router.canGoBack()) router.back();
  else router.replace("/(tabs)/settings");
}

export default function SettingsDetail() {
  const { section } = useLocalSearchParams<{ section: string }>();
  const { appearance, dashboard, morning, timeFormat } = settings(
    useHub((state) => state.rows),
  );

  switch (section) {
    case "dashboard":
      return (
        <SettingsPage title="Home dashboard" onBack={backToSettings}>
          <DashboardSettings dashboard={dashboard} />
        </SettingsPage>
      );
    case "appearance":
      return (
        <SettingsPage title="Appearance" onBack={backToSettings}>
          <AppearancePanel appearance={appearance} />
        </SettingsPage>
      );
    case "time-format":
      return (
        <SettingsPage title="Time format" onBack={backToSettings}>
          <SettingsGroup title="Clock display">
            {timeFormats.map((format) => (
              <SettingsRow
                key={format}
                title={format}
                icon="clock"
                numeric
                value={formatTime("14:30", format)}
                checked={timeFormat === format}
                onPress={() => setSetting({ key: "timeFormat", format })}
              />
            ))}
          </SettingsGroup>
        </SettingsPage>
      );
    case "reminder-time":
      return (
        <SettingsPage title="All-day reminder time" onBack={backToSettings}>
          <SettingsCard title="Daily alert">
            <Label small>
              Choose when reminders without a set time alert you.
            </Label>
            <Picker
              mode="time"
              value={morning}
              onChange={(time) =>
                run(() => setSetting({ key: "morning", time }))
              }
            />
          </SettingsCard>
          {Platform.OS === "web" && (
            <Label small>
              Browser alerts require notification permission and an open tab.
            </Label>
          )}
        </SettingsPage>
      );
    default:
      return <Redirect href="/(tabs)/settings" />;
  }
}
