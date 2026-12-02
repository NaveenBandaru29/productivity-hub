import { router } from "expo-router";
import { useHub } from "../hub/storage";
import { preferences, nextWaterReminder } from "./hydration";

export async function waterPermission() {
  return typeof Notification === "undefined"
    ? "unavailable"
    : Notification.permission;
}
export async function enableWaterPermission() {
  if ((await waterPermission()) === "default")
    return Notification.requestPermission();
  return waterPermission();
}

let timer: ReturnType<typeof setTimeout> | undefined;
export function reconcileWaterAlerts() {
  clearTimeout(timer);
  if (
    typeof Notification === "undefined" ||
    Notification.permission !== "granted"
  )
    return;
  const next = nextWaterReminder(
    preferences(useHub.getState().rows),
    new Date(),
  );
  if (!next) return;
  timer = setTimeout(
    () => {
      if (Notification.permission === "granted") {
        const alert = new Notification("Time for water", {
          body: "Take a drink and log it in Water.",
          tag: "water/" + next.at.getTime(),
        });
        alert.onclick = () => {
          window.focus();
          router.push("/water");
          alert.close();
        };
      }
      reconcileWaterAlerts();
    },
    Math.max(1, next.at.getTime() - Date.now()),
  );
}
export async function openWaterSettings() {
  window.alert(
    "Open this site's permissions in your browser address bar and allow notifications.",
  );
}
