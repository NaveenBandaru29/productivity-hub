import { useState } from "react";
import { Btn, Label, Row } from "../hub/ui";
import { ActionSheet } from "../hub/action-sheet";
import { openRestrictionSettings, type UsageStatus } from "./usage";

interface AccessCopy {
  on: string;
  connecting: string;
  off: string;
  explain: string;
  privacy: string;
  action: string;
  fallback: string;
}

// Default blocker: Usage Access finds the foreground app, "display over other apps" covers it.
const overlayCopy: AccessCopy = {
  on: "Blocking access is on.",
  connecting: "Blocking access is on.",
  off: "Allow display over other apps to block apps.",
  explain:
    "Digital Wellbeing uses Usage Access to see which app is open, and the Display over other apps permission to cover it with a blocking screen when a daily rule you choose is reached.",
  privacy:
    "Digital Wellbeing does not read screen content, perform taps, or send usage information off this device. While a blocking rule is active, Android shows an \"App limits are on\" notification. You can turn off this access in Android Settings at any time.",
  action: "Continue to Display over other apps",
  fallback:
    "Open Android Settings, then Apps, Minimal Productivity Hub, and allow Display over other apps.",
};

// Legacy blocker: the Accessibility service, used only by builds with WELLBEING_BLOCKING_MODE=accessibility.
const accessibilityCopy: AccessCopy = {
  on: "Restriction access is on.",
  connecting: "Android is connecting restriction access.",
  off: "Restriction access is off.",
  explain:
    "Android Accessibility access lets Digital Wellbeing identify the foreground app by its package name and display a blocking screen when a daily rule you choose is reached.",
  privacy:
    "Digital Wellbeing does not read screen content, perform taps, or send usage information off this device. You can turn off this access in Android Settings at any time.",
  action: "Continue to Accessibility settings",
  fallback:
    "Open Android Settings, then Accessibility, and select Digital Wellbeing app limits.",
};

export function RestrictionAccess({
  status,
}: {
  status: UsageStatus | null | undefined;
}) {
  const [confirm, setConfirm] = useState(false);
  if (!status?.restrictionSupported) return null;
  const copy =
    status.restrictionMode === "accessibility" ? accessibilityCopy : overlayCopy;
  const access = status.restrictionConnected
    ? copy.on
    : status.restrictionEnabled
      ? copy.connecting
      : copy.off;
  return (
    <>
      <Label small>{access} Enable blocking on individual daily limits.</Label>
      <Btn
        icon="settings"
        title="Blocking access settings"
        onPress={() => setConfirm(true)}
      />
      {confirm && (
        <ActionSheet
          title="Blocking access"
          closeLabel="Close blocking access"
          onClose={() => setConfirm(false)}
        >
          <Label>{copy.explain}</Label>
          <Label small>{copy.privacy}</Label>
          <Row>
            <Btn title="Cancel" onPress={() => setConfirm(false)} />
            <Btn
              primary
              title={copy.action}
              onPress={async () => {
                if (!(await openRestrictionSettings()))
                  throw new Error(copy.fallback);
                setConfirm(false);
              }}
            />
          </Row>
        </ActionSheet>
      )}
    </>
  );
}
