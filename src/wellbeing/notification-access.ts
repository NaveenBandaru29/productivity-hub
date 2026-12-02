import * as Notifications from "expo-notifications";
import { Linking, Platform } from "react-native";
import { openUsageNotificationSettings } from "./usage";

export async function notificationAccess() {
  return (await Notifications.getPermissionsAsync()).granted;
}
export async function openWellbeingNotificationSettings() {
  if (!await openUsageNotificationSettings()) await Linking.openSettings();
}

export async function requestWellbeingAlerts() {
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("wellbeing", {
      name: "Digital Wellbeing", importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  return await notificationAccess() || (await Notifications.requestPermissionsAsync()).granted;
}
