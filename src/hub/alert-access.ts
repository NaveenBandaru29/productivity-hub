import { askAccess, type AccessStep } from "./access";
import { exactAlarmStep } from "./exact-alarms";
import { allowNotifications, notificationsAllowed } from "./notification-access";

export const notificationStep = (why: string): AccessStep => ({
  id: "notifications",
  icon: "bell",
  title: "Notifications",
  why,
  granted: notificationsAllowed,
  allow: allowNotifications,
});

/**
 * Asks for what an alert needs to appear, and to appear on time. True once
 * notifications are allowed; punctual alarms are offered once and stay optional.
 */
export function askForAlerts({
  title,
  why,
  timed = true,
}: {
  title: string;
  why: string;
  /** The alert is due at a set time, rather than when something is noticed. */
  timed?: boolean;
}) {
  return askAccess({
    title,
    icon: "bell",
    steps: [notificationStep(why), ...(timed ? [exactAlarmStep] : [])],
  });
}
