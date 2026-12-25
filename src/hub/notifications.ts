import { supportsCustomChannels, notificationChannel } from "./notification-channel";
import { AndroidImportance } from "expo-notifications";
import * as N from "expo-notifications";
import deviceStorage from "expo-sqlite/kv-store";
import { Linking } from "react-native";
import { router } from "expo-router";
import { settings, useHub, write } from "./storage";
import { openPopup } from "./popup-store";
import { offerExactAlarms } from "./exact-alarms";
import { selectReminders, eventRow } from "../reminders/records";
import { emptyEvent, itemAt } from "../reminders/model";
import { pendingAlerts } from "../reminders/alerts";
const category = "reminders",
  channel = "reminders";
N.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});
export async function configureAlerts() {
  if (supportsCustomChannels())
    await N.setNotificationChannelAsync(channel, {
      name: "Reminders",
      importance: AndroidImportance.HIGH,
    });
  await N.setNotificationCategoryAsync(category, [
    {
      identifier: "complete",
      buttonTitle: "Complete",
      options: { opensAppToForeground: true },
    },
    {
      identifier: "snooze",
      buttonTitle: "Snooze…",
      options: { opensAppToForeground: true },
    },
    {
      identifier: "open",
      buttonTitle: "Open",
      options: { opensAppToForeground: true },
    },
  ]);
}
const permissionPromptKey = "notifications.permission-prompted";
async function requestPermissionIfNeeded() {
  const current = await N.getPermissionsAsync();
  if (current.granted || !current.canAskAgain) return current;
  if (await deviceStorage.getItemAsync(permissionPromptKey)) return current;

  const permission = await N.requestPermissionsAsync();
  await deviceStorage.setItemAsync(permissionPromptKey, "1");
  return permission;
}

let permissionRequest: ReturnType<typeof requestPermissionIfNeeded> | undefined;
export function offerNotificationPermission() {
  permissionRequest ??= requestPermissionIfNeeded().finally(() => {
    permissionRequest = undefined;
  });
  return permissionRequest;
}

export async function requestAlerts() {
  await configureAlerts();
  const permission = await offerNotificationPermission();
  if (!permission.granted)
    openPopup({
      tone: "warning",
      icon: "bell",
      title: "Reminder saved",
      description:
        "Notifications are off, so no alert will appear at the chosen time. Turn them on to get reminded.",
      confirmLabel: "Open settings",
      cancelLabel: "Later",
      onConfirm: async () => {
        await Linking.openSettings();
      },
    });
  await reconcile();
  await offerExactAlarms();
}
let queue = Promise.resolve();
export function reconcile() {
  const work = queue.then(async () => {
    const rows = useHub.getState().rows;
    const permitted = (await N.getPermissionsAsync()).granted;
    const wanted = permitted
      ? pendingAlerts(selectReminders(rows), settings(rows).morning, new Date())
      : [];
    const active = await N.getAllScheduledNotificationsAsync();
    const keep = new Set<string>();
    for (const n of active) {
      if (!n.identifier.startsWith("reminders/")) continue;
      const p = wanted.find((x) => x.id === n.identifier);
      if (p && n.content.data?.at === p.date && n.content.title === p.title) {
        keep.add(p.id);
        continue;
      }
      await N.cancelScheduledNotificationAsync(n.identifier);
    }
    for (const p of wanted)
      if (!keep.has(p.id))
        await N.scheduleNotificationAsync({
          identifier: p.id,
          content: {
            title: p.title,
            sound: "default",
            categoryIdentifier: category,
            data: {
              module: category,
              series: p.series,
              original: p.original,
              at: p.date,
            },
          },
          trigger: {
            type: N.SchedulableTriggerInputTypes.DATE,
            date: new Date(p.date),
            ...notificationChannel(channel),
          },
        });
  });
  queue = work.catch(() => {});
  return work;
}
export async function handleResponse(response: N.NotificationResponse) {
  const payload = response.notification.request.content.data;
  if (
    payload?.module !== category ||
    typeof payload.series !== "string" ||
    typeof payload.original !== "string"
  )
    return;
  const d = selectReminders(useHub.getState().rows),
    s = d.series.find((x) => x.id === payload.series);
  const item = s && itemAt(s, payload.original, d.events);
  if (!item) return;
  if (response.actionIdentifier === "complete")
    await write([
      eventRow({
        ...(item.event ?? emptyEvent(s!.id, item.original)),
        completed: item.event?.completed ?? Date.now(),
        snooze: null,
      }),
    ]);
  else
    router.push({
      pathname: "/edit",
      params: {
        series: item.series.id,
        original: item.original,
        ...(response.actionIdentifier === "snooze" ? { action: "snooze" } : {}),
      },
    });
}
