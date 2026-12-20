import { AndroidImportance } from "expo-notifications";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { notificationChannel, supportsCustomChannels } from "../hub/notification-channel";
import { alertPrefix, type PhaseAlert } from "./model";

const channel = "pomodoro";
async function prepareChannel() {
  if (supportsCustomChannels())
    await Notifications.setNotificationChannelAsync(channel, {
      name: "Pomodoro phases",
      importance: AndroidImportance.HIGH,
    });
}

export async function pomodoroPermission() {
  const permission = await Notifications.getPermissionsAsync();
  return permission.granted ? "granted" : permission.canAskAgain ? "default" : "denied";
}
export async function enablePomodoroPermission() {
  await prepareChannel();
  if ((await pomodoroPermission()) === "default") await Notifications.requestPermissionsAsync();
  return pomodoroPermission();
}

/** Replaces the scheduled phase-end alerts with `wanted`, keeping matches. */
export async function updatePomodoroAlerts(pending: PhaseAlert[]) {
  const all = await Notifications.getAllScheduledNotificationsAsync();
  const existing = all.filter((n) => n.identifier.startsWith(alertPrefix));
  const capacity = Platform.OS === "ios" ? Math.max(0, Math.min(3, 64 - (all.length - existing.length))) : 3;
  const wanted =
    pending.length && (await pomodoroPermission()) === "granted" ? pending.slice(0, capacity) : [];
  const keep = new Set<string>();
  for (const request of existing) {
    const match = wanted.find((a) => a.id === request.identifier);
    if (match && match.body === request.content.body) keep.add(match.id);
    else await Notifications.cancelScheduledNotificationAsync(request.identifier);
  }
  if (wanted.length) await prepareChannel();
  for (const alert of wanted) {
    if (keep.has(alert.id) || alert.at <= Date.now()) continue;
    await Notifications.scheduleNotificationAsync({
      identifier: alert.id,
      content: { title: alert.title, body: alert.body, data: { module: "pomodoro" } },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(alert.at),
        ...notificationChannel(channel),
      },
    });
  }
}
