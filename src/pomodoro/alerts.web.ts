import { router } from "expo-router";
import type { PhaseAlert } from "./model";

const timers = new Map<string, { alert: PhaseAlert; handle: ReturnType<typeof setTimeout> }>();

export async function pomodoroPermission() {
  return typeof Notification === "undefined" ? "unavailable" : Notification.permission;
}
export async function enablePomodoroPermission() {
  if ((await pomodoroPermission()) === "default") return Notification.requestPermission();
  return pomodoroPermission();
}

export async function updatePomodoroAlerts(pending: PhaseAlert[]) {
  const wanted =
    typeof Notification !== "undefined" && Notification.permission === "granted" ? pending : [];
  for (const [id, item] of timers) {
    if (wanted.some((a) => a.id === id && a.body === item.alert.body)) continue;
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
        router.push("/pomodoro");
        n.close();
      };
    }, remaining);
    timers.set(alert.id, { alert, handle });
  }
}
