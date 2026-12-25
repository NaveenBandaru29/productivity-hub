import { AndroidImportance } from "expo-notifications";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { notificationChannel, supportsCustomChannels } from "../hub/notification-channel";
import { alertPrefix, type EventAlert } from "./model";

const channel = "planner";
async function prepareChannel() {
  if (supportsCustomChannels())
    await Notifications.setNotificationChannelAsync(channel, {
      name: "Calendar events",
      importance: AndroidImportance.HIGH,
    });
}

export async function plannerPermission() {
  const permission = await Notifications.getPermissionsAsync();
  return permission.granted ? "granted" : permission.canAskAgain ? "default" : "denied";
}

/**
 * Replaces the scheduled event alerts with `pending`, keeping matches. An alert
 * already in the shade goes once its event is deleted or moved, which leaves
 * its ID out of `current`.
 */
export async function updateEventAlerts(
  pending: (EventAlert & { body: string })[],
  current: ReadonlySet<string>,
) {
  for (const { request } of await Notifications.getPresentedNotificationsAsync())
    if (request.identifier.startsWith(alertPrefix) && !current.has(request.identifier))
      await Notifications.dismissNotificationAsync(request.identifier);
  const all = await Notifications.getAllScheduledNotificationsAsync();
  const existing = all.filter((n) => n.identifier.startsWith(alertPrefix));
  // iOS keeps 64 pending notifications per app; leave room for the other modules.
  const capacity =
    Platform.OS === "ios" ? Math.max(0, Math.min(10, 64 - (all.length - existing.length))) : 20;
  const wanted =
    pending.length && (await plannerPermission()) === "granted" ? pending.slice(0, capacity) : [];
  const keep = new Set<string>();
  for (const request of existing) {
    const match = wanted.find((a) => a.id === request.identifier);
    if (match && match.body === request.content.body && match.title === request.content.title)
      keep.add(match.id);
    else await Notifications.cancelScheduledNotificationAsync(request.identifier);
  }
  if (wanted.length) await prepareChannel();
  for (const alert of wanted) {
    if (keep.has(alert.id) || alert.at <= Date.now()) continue;
    await Notifications.scheduleNotificationAsync({
      identifier: alert.id,
      content: {
        title: alert.title,
        body: alert.body,
        data: { module: "planner", date: alert.date },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(alert.at),
        ...notificationChannel(channel),
      },
    });
  }
}
