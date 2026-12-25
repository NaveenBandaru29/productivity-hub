import { askForWellbeingAlerts, type WellbeingAlert } from "./alert-request";

export async function notificationAccess() {
  return typeof Notification !== "undefined" && Notification.permission === "granted";
}
export async function requestWellbeingAlerts(kind: WellbeingAlert) {
  await askForWellbeingAlerts(kind);
  return notificationAccess();
}
