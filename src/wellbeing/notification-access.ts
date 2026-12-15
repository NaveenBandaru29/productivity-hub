import { supportsCustomChannels } from "../hub/notification-channel";
import { AndroidImportance } from "expo-notifications";
import * as Notifications from "expo-notifications";
import { Linking } from "react-native";
import { openUsageNotificationSettings } from "./usage";

export async function notificationAccess() {
  return (await Notifications.getPermissionsAsync()).granted;
}
export async function openWellbeingNotificationSettings() {
  if (!await openUsageNotificationSettings()) await Linking.openSettings();
}

export async function requestWellbeingAlerts() {
  if (supportsCustomChannels()) {
    await Notifications.setNotificationChannelAsync("wellbeing", {
      name: "Digital Wellbeing", importance: AndroidImportance.DEFAULT,
    });
  }
  return await notificationAccess() || (await Notifications.requestPermissionsAsync()).granted;
}
