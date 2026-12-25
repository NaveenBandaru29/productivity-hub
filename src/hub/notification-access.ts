import * as Notifications from "expo-notifications";
import { askPermission } from "./ask-permission";

export async function notificationsAllowed() {
  return (await Notifications.getPermissionsAsync()).granted;
}

/** Shows Android's or iOS's own question, or opens Settings once it won't appear again. */
export const allowNotifications = () =>
  askPermission(() => Notifications.requestPermissionsAsync());
