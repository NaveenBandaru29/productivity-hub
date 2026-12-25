import { supportsCustomChannels, notificationChannel } from "./notification-channel";
import { AndroidImportance } from "expo-notifications";
import * as N from "expo-notifications";
import { router } from "expo-router";
import { settings, useHub, write } from "./storage";
import { askAccess } from "./access";
import { askForAlerts, notificationStep } from "./alert-access";
import { readFlag, writeFlag } from "./device-flags";
import { exactAlarmStep } from "./exact-alarms";
import { notificationsAllowed } from "./notification-access";
import { run } from "./ui";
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
const reminderWhy = "Without them, no alert appears at the time you chose.";

/** For reminders that arrived with a backup: asks once, when the hub opens. */
export async function offerNotificationPermission() {
  if ((await notificationsAllowed()) || (await readFlag(permissionPromptKey)))
    return;
  await askAccess({
    title: "Get your reminders",
    icon: "bell",
    steps: [
      { ...notificationStep(reminderWhy), once: permissionPromptKey },
      exactAlarmStep,
    ],
  });
}

/** After a reminder is saved. Never waits for the answer: the reminder is safe either way. */
export async function requestAlerts() {
  await configureAlerts();
  await reconcile();
  // Asked here, so opening the hub has no reason to ask again.
  await writeFlag(permissionPromptKey, "1");
  run(async () => {
    if (await askForAlerts({ title: "Get your reminders", why: reminderWhy }))
      await reconcile();
  });
}
let queue = Promise.resolve();
export function reconcile() {
  const work = queue.then(async () => {
    const rows = useHub.getState().rows;
    const data = selectReminders(rows);
    const permitted = (await N.getPermissionsAsync()).granted;
    const wanted = permitted
      ? pendingAlerts(data, settings(rows).morning, new Date())
      : [];
    // An alert already in the shade goes once its reminder is done, deleted or
    // set for later, so nobody is asked again about something they dealt with.
    for (const { request } of await N.getPresentedNotificationsAsync()) {
      const { series: id, original } = request.content.data ?? {};
      if (!request.identifier.startsWith("reminders/")) continue;
      const series = data.series.find((s) => s.id === id);
      const item =
        series && typeof original === "string"
          ? itemAt(series, original, data.events)
          : undefined;
      if (!item || item.event?.completed || wanted.some((a) => a.id === request.identifier))
        await N.dismissNotificationAsync(request.identifier);
    }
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
