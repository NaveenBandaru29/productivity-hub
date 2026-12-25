import { supportsCustomChannels, notificationChannel } from "../hub/notification-channel";
import { allowNotifications, notificationsAllowed } from "../hub/notification-access";
import { AndroidImportance } from "expo-notifications";
import * as Notifications from "expo-notifications";
import { Linking } from "react-native";
import { useHub } from "../hub/storage";
import { preferences } from "./hydration";

const channel = "water";
async function prepareChannel() {
  if (supportsCustomChannels())
    await Notifications.setNotificationChannelAsync(channel, {
      name: "Hydration reminders",
      importance: AndroidImportance.DEFAULT,
    });
}
export async function waterPermission() {
  return (await notificationsAllowed()) ? "granted" : "default";
}
export async function enableWaterPermission() {
  await prepareChannel();
  if (!(await notificationsAllowed())) await allowNotifications();
  return waterPermission();
}
export const openWaterSettings = () => Linking.openSettings();

let queue = Promise.resolve();
export function reconcileWaterAlerts() {
  const work = queue.then(async () => {
    const active = await Notifications.getAllScheduledNotificationsAsync();
    const permitted = (await waterPermission()) === "granted";
    await syncWaterAlerts(active, permitted);
  });
  queue = work.catch(() => {});
  return work;
}
async function syncWaterAlerts(
  active: Notifications.NotificationRequest[],
  permitted: boolean,
) {
  const prefs = preferences(useHub.getState().rows);
  const wanted = new Set(
    permitted && prefs.alerts ? prefs.times.map((time) => "water/" + time) : [],
  );
  for (const alert of active) {
    if (!alert.identifier.startsWith("water/")) continue;
    if (!wanted.delete(alert.identifier))
      await Notifications.cancelScheduledNotificationAsync(alert.identifier);
  }
  if (wanted.size) await prepareChannel();
  for (const id of wanted) {
    const [hour, minute] = id.slice(6).split(":").map(Number);
    await Notifications.scheduleNotificationAsync({
      identifier: id,
      content: {
        title: "Time for water",
        body: "Take a drink and log it in Water.",
        data: { module: "water" },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour,
        minute,
        ...notificationChannel(channel),
      },
    });
  }
}
