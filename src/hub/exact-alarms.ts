import * as N from "expo-notifications";
import { useEffect, useState } from "react";
import { AppState, Platform } from "react-native";
import { readFlag, writeFlag } from "./device-flags";
import { openPopup } from "./popup-store";

/**
 * Android's "Alarms & reminders" access. Without it alerts still arrive, but
 * Android picks the moment, which can be up to an hour late.
 */
const promptedFlag = "notifications.exact-prompted";
const scheduledFlag = "notifications.exact-scheduled";

/** `null` where there is nothing to allow: iOS, the web and older hosts. */
export async function exactAlarmsAllowed() {
  if (Platform.OS !== "android") return null;
  try {
    return (await N.getExactAlarmPermissionsAsync()).granted;
  } catch {
    return null;
  }
}

/** Opens Android's own switch, and resolves when the person comes back. */
export const allowExactAlarms = () => N.requestExactAlarmPermissionsAsync();

/**
 * An alert keeps the precision it was scheduled with, and Android drops exact
 * ones when access is withdrawn. So a change clears them all, for the
 * reconcile that follows to schedule again.
 */
export async function syncExactAlarms() {
  const allowed = await exactAlarmsAllowed();
  if (allowed === null) return;
  const now = allowed ? "1" : "0";
  if (((await readFlag(scheduledFlag)) ?? "0") === now) return;
  for (const request of await N.getAllScheduledNotificationsAsync())
    await N.cancelScheduledNotificationAsync(request.identifier);
  await writeFlag(scheduledFlag, now);
}

/** Asks once, and only when an alert is waiting that could come late. */
export async function offerExactAlarms() {
  if ((await exactAlarmsAllowed()) !== false) return;
  if (await readFlag(promptedFlag)) return;
  if (!(await N.getPermissionsAsync()).granted) return;
  if (!(await N.getAllScheduledNotificationsAsync()).length) return;
  await writeFlag(promptedFlag, "1");
  openPopup({
    id: "exact-alarms",
    tone: "info",
    icon: "bell",
    title: "Get reminders on time",
    description:
      "Android can hold reminders back, sometimes by up to an hour. Turn on “Alarms & reminders” for this app and they arrive at the time you set.",
    confirmLabel: "Allow",
    cancelLabel: "Not now",
    onConfirm: allowExactAlarms,
  });
}

/** Follows the switch while a screen is open, including a trip to Settings. */
export function useExactAlarms() {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  useEffect(() => {
    let current = true;
    const refresh = () =>
      void exactAlarmsAllowed().then((next) => {
        if (current) setAllowed(next);
      });
    refresh();
    const app = AppState.addEventListener("change", (state) => {
      if (state === "active") refresh();
    });
    return () => {
      current = false;
      app.remove();
    };
  }, []);
  return allowed;
}
