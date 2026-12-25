import { supportsCustomChannels } from "../hub/notification-channel";
import { AndroidImportance } from "expo-notifications";
import * as Notifications from "expo-notifications";
import { Linking } from "react-native";
import { askForWellbeingAlerts, type WellbeingAlert } from "./alert-request";
import { openUsageNotificationSettings } from "./usage";

export async function notificationAccess() {
  return (await Notifications.getPermissionsAsync()).granted;
}
export async function openWellbeingNotificationSettings() {
  if (!await openUsageNotificationSettings()) await Linking.openSettings();
}

export async function requestWellbeingAlerts(kind: WellbeingAlert) {
  if (supportsCustomChannels()) {
    await Notifications.setNotificationChannelAsync("wellbeing", {
      name: "Digital Wellbeing", importance: AndroidImportance.DEFAULT,
    });
  }
  return askForWellbeingAlerts(kind);
}
