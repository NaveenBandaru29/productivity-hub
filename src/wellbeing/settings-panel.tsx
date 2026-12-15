import { useCallback, useEffect, useState } from "react";
import {
  AppState,
  Linking,
  Platform,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router } from "expo-router";
import { spacing, typography } from "../hub/design";
import { Label, run, useColors } from "../hub/ui";
import { usePopup } from "../hub/popup";
import { SettingsToggle } from "../hub/settings-ui";
import { mutateRows, useTimeFormat } from "../hub/storage";
import { formatDate } from "../hub/format-date";
import { clockTime, formatTime } from "../hub/format-time";
import {
  notificationAccess,
  openWellbeingNotificationSettings,
  requestWellbeingAlerts,
} from "./notification-access";
import { purgeFocusHistory } from "./focus-model";
import { updatePreferences, usePreferences } from "./preferences";
import { clearUsageHistory, openUsageSettings, setUsageEnabled } from "./usage";
import { refreshUsage, useWellbeingUsage } from "./usage-context";
import { Panel, ActionRow, CardHeading } from "./ui";
import { RestrictionAccess } from "./restriction-access";

export async function connectUsage() {
  await setUsageEnabled(true);
  if (!(await openUsageSettings())) {
    throw new Error(
      "Open Android Settings, then Special app access and Usage access, and select Minimal Productivity Hub.",
    );
  }
  await refreshUsage();
}

export function SettingsPanel({ wide = false }: { wide?: boolean }) {
  const { status, error } = useWellbeingUsage();
  const c = useColors();
  const prefs = usePreferences();
  const format = useTimeFormat();
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [denied, setDenied] = useState(false);
  const { confirm, notify } = usePopup();

  const checkAlerts = useCallback(async () => {
    const granted = await notificationAccess();
    setAllowed(granted);
    if (granted) setDenied(false);
  }, []);
  useEffect(() => {
    run(checkAlerts);
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") run(checkAlerts);
    });
    return () => sub.remove();
  }, [checkAlerts]);
  const last = status?.lastRefresh ? new Date(status.lastRefresh) : null;
  const accessLabel = !status
    ? "Checking usage access…"
    : !status.supported
      ? "Voluntary focus available"
      : !status.granted
        ? "Usage permission needed"
        : status.locked
          ? "Device locked"
          : status.enabled
            ? "Local tracking is on"
            : "Local tracking is paused";
  const permissionLabel =
    allowed === null
      ? "Checking permission…"
      : allowed
        ? "Notifications allowed"
        : "Notifications off";

  async function toggle(key: "warnings" | "sessionAlerts", enabled: boolean) {
    if (enabled) {
      const granted = await requestWellbeingAlerts();
      setAllowed(granted);
      setDenied(!granted);
      if (!granted) return;
    }
    await updatePreferences({ [key]: enabled });
  }

  async function clearHistory() {
    await refreshUsage();
    await clearUsageHistory();
    await mutateRows((rows) => purgeFocusHistory(rows, Date.now()));
    await refreshUsage();
  }

  return (
    <>
      <View style={[styles.access, wide && styles.columns]}>
        <View style={wide && styles.column}>
          <Panel>
            <CardHeading
              icon="system"
              title="Device access"
              detail={accessLabel}
            />
            <Label small>
              {status?.supported
                ? "Android measures foreground activity. Daily limits can use optional blocking. Focus sessions provide advisory feedback."
                : "Focus sessions and goals are available here. Device usage reports require the native Android build."}
            </Label>
            {!!status?.supported && (
              <>
                <ActionRow
                  icon="system"
                  title={
                    status.granted
                      ? "Usage Access settings"
                      : "Grant Usage Access"
                  }
                  onPress={connectUsage}
                />
                {status.granted && (
                  <SettingsToggle
                    title="Local tracking"
                    icon="insights"
                    enabled={status.enabled}
                    onChange={async (enabled) => {
                      await setUsageEnabled(enabled);
                      await refreshUsage();
                    }}
                  />
                )}
              </>
            )}
            <RestrictionAccess status={status} />
            <Text style={[typography.numeric, { color: c.muted }]}>
              Last refresh ·{" "}
              {last
                ? formatDate(last) +
                  " · " +
                  formatTime(
                    clockTime(last.getHours(), last.getMinutes()),
                    format,
                  )
                : "No measurement yet"}
            </Text>
            {error && <Label small>{error}</Label>}
          </Panel>
        </View>
        <View style={wide && styles.column}>
          <Panel>
            <CardHeading
              icon="bell"
              title="Notifications"
              detail={permissionLabel}
            />
            {!!status?.supported && (
              <SettingsToggle
                compact
                title="Daily limit notifications"
                icon="bell"
                enabled={prefs.warnings}
                onChange={(enabled) => toggle("warnings", enabled)}
              />
            )}
            {!!status?.supported &&
              prefs.warnings &&
              allowed === true &&
              !status.notificationsGranted && (
                <ActionRow
                  title="Limit notification settings"
                  detail="The Digital Wellbeing channel is disabled."
                  icon="settings"
                  onPress={openWellbeingNotificationSettings}
                />
              )}
            <SettingsToggle
              compact
              title="Focus alerts"
              icon="time"
              enabled={prefs.sessionAlerts}
              onChange={(enabled) => toggle("sessionAlerts", enabled)}
            />
            <Label small>
              {Platform.OS === "web"
                ? "Keep this tab open for browser alerts."
                : "Background checks are best effort. Battery restrictions can delay warnings."}
            </Label>
            {(denied ||
              (allowed === false &&
                (prefs.warnings || prefs.sessionAlerts))) && (
              <>
                <Label>
                  Enable notifications in{" "}
                  {Platform.OS === "web"
                    ? "your browser’s site settings"
                    : "device settings"}{" "}
                  to receive alerts.
                </Label>
                {Platform.OS !== "web" && (
                  <ActionRow
                    title="Open settings"
                    icon="settings"
                    onPress={() => Linking.openSettings()}
                  />
                )}
              </>
            )}
          </Panel>
        </View>
      </View>
      <Panel>
        <CardHeading icon="list" title="Local history" />
        <Label small>
          Android keeps 90 days of usage totals on this phone. Manual backups
          include goals and rules. Usage history, sessions and app selections
          stay on this device.
        </Label>
        <ActionRow
          danger
          title="Clear wellbeing history"
          icon="delete"
          onPress={() =>
            void confirm({
              tone: "danger",
              icon: "history",
              title: "Clear wellbeing history?",
              description:
                "Usage totals and finished focus sessions are deleted from this device. Goals, limits and other settings stay.",
              details: [
                {
                  label: "Deletes",
                  value: "Usage totals and finished focus sessions",
                },
                { label: "Keeps", value: "Goals, limits and settings" },
              ],
              confirmLabel: "Clear history",
              cancelLabel: "Keep history",
              onConfirm: async () => {
                await clearHistory();
                notify({
                  tone: "success",
                  title: "Wellbeing history cleared",
                  description: "Your goals, limits and settings were kept.",
                  confirmLabel: "Done",
                  hideCancel: true,
                });
              },
            })
          }
        />
      </Panel>
      <ActionRow
        title="Hub settings"
        detail="Appearance, time format and backup"
        icon="settings"
        onPress={() => router.push("/settings")}
      />
    </>
  );
}

const styles = StyleSheet.create({
  access: { gap: spacing.lg },
  columns: { flexDirection: "row", alignItems: "flex-start" },
  column: { flex: 1, minWidth: 0 },
});
