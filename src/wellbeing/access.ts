import { askAccess, type AccessStep } from "../hub/access";
import {
  getUsageStatus,
  openBatterySettings,
  openRestrictionSettings,
  openUsageSettings,
  setUsageEnabled,
  type UsageStatus,
} from "./usage";
import { refreshUsage } from "./usage-context";

async function open(settings: () => Promise<boolean>, path: string) {
  if (!(await settings())) throw new Error("Open Android Settings, then " + path);
}
const openUsage = () =>
  open(
    openUsageSettings,
    "Special app access and Usage access, and select Minimal Productivity Hub.",
  );

// Android holds these switches back from apps installed outside a store.
const restricted =
  "If Android says “Restricted setting”, open this app’s App info, tap ⋮ and choose Allow restricted settings, then try again.";

const usageStep: AccessStep = {
  id: "usage",
  icon: "insights",
  title: "Usage access",
  why: "Shows which app is open and for how long. Totals stay on this device.",
  granted: async () => {
    const status = await getUsageStatus();
    return status.granted && status.enabled;
  },
  allow: async () => {
    await setUsageEnabled(true);
    if (!(await getUsageStatus()).granted) await openUsage();
  },
};

// Default blocker: Usage Access finds the foreground app, "display over other apps" covers it.
const overlayStep: AccessStep = {
  id: "overlay",
  icon: "cards",
  title: "Display over other apps",
  why: "Covers an app with the block page when its limit is reached.",
  granted: async () => (await getUsageStatus()).restrictionConnected === true,
  allow: () =>
    open(
      openRestrictionSettings,
      "Apps, Minimal Productivity Hub, and allow Display over other apps.",
    ),
};

const batteryStep: AccessStep = {
  id: "battery",
  icon: "system",
  title: "Unrestricted battery",
  why: "Open Battery or Battery saver and choose No restrictions or Unrestricted. Otherwise some phones stop blocking in the background.",
  granted: async () => (await getUsageStatus()).batteryUnrestricted !== false,
  allow: () =>
    open(
      openBatterySettings,
      "Apps, Minimal Productivity Hub, and allow unrestricted battery use.",
    ),
};

// Legacy blocker: the Accessibility service, used only by builds with WELLBEING_BLOCKING_MODE=accessibility.
const accessibilityStep: AccessStep = {
  id: "accessibility",
  icon: "system",
  title: "Accessibility access",
  why: "Lets Digital Wellbeing identify the foreground app by its package name and display a blocking screen when a daily rule you choose is reached.",
  granted: async () => (await getUsageStatus()).restrictionConnected === true,
  allow: () =>
    open(
      openRestrictionSettings,
      "Accessibility, and select Digital Wellbeing app limits.",
    ),
};

const privacy =
  "Digital Wellbeing does not read screen content, perform taps, or send usage information off this device. ";

/** What blocking still needs, by the names Android gives it. Empty when it can work. */
export function blockingNeeds(status: UsageStatus) {
  const needs: string[] = [];
  if (!status.granted || !status.enabled) needs.push(usageStep.title);
  if (!status.restrictionConnected)
    needs.push(
      (status.restrictionMode === "accessibility"
        ? accessibilityStep
        : overlayStep
      ).title,
    );
  if (
    status.restrictionMode !== "accessibility" &&
    status.batteryUnrestricted === false
  )
    needs.push(batteryStep.title);
  return needs;
}

export async function askForBlocking(
  status: UsageStatus,
  { review = false } = {},
) {
  const legacy = status.restrictionMode === "accessibility";
  const allowed = await askAccess({
    title: "Set up app blocking",
    icon: "wellbeing",
    review,
    steps: legacy
      ? [usageStep, accessibilityStep]
      : [usageStep, overlayStep, batteryStep],
    note:
      privacy +
      (legacy
        ? ""
        : "While a blocking rule is active, Android shows an “App limits are on” notification. ") +
      "You can turn this off in Android Settings at any time.\n\n" +
      restricted,
  });
  await refreshUsage();
  return allowed;
}

/** Turns tracking on, explaining the access it needs. Opens the setting when it is already on. */
export async function connectUsage() {
  if ((await getUsageStatus()).granted) {
    await setUsageEnabled(true);
    await openUsage();
  } else
    await askAccess({
      title: "See your screen time",
      icon: "insights",
      steps: [usageStep],
      note: restricted,
    });
  await refreshUsage();
}
