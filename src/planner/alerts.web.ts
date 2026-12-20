import { router } from "expo-router";
import type { EventAlert } from "./model";

type Pending = EventAlert & { body: string };
const timers = new Map<string, { alert: Pending; handle: ReturnType<typeof setTimeout> }>();

export async function plannerPermission() {
  return typeof Notification === "undefined" ? "unavailable" : Notification.permission;
}
export async function enablePlannerPermission() {
  if ((await plannerPermission()) === "default") return Notification.requestPermission();
  return plannerPermission();
}

/** Keeps in-page timers for the alerts that fire while the tab stays open. */
export async function updateEventAlerts(pending: Pending[]) {
  const wanted =
    typeof Notification !== "undefined" && Notification.permission === "granted" ? pending : [];
  for (const [id, item] of timers) {
    if (wanted.some((a) => a.id === id && a.body === item.alert.body && a.title === item.alert.title))
      continue;
    clearTimeout(item.handle);
    timers.delete(id);
  }
  for (const alert of wanted) {
    const remaining = alert.at - Date.now();
    if (timers.has(alert.id) || remaining < 0 || remaining > 2147483647) continue;
    const handle = setTimeout(() => {
      timers.delete(alert.id);
      if (Notification.permission !== "granted") return;
      const n = new Notification(alert.title, { body: alert.body, tag: alert.id });
      n.onclick = () => {
        window.focus();
        router.push({ pathname: "/calendar", params: { date: alert.date } });
        n.close();
      };
    }, remaining);
    timers.set(alert.id, { alert, handle });
  }
}
