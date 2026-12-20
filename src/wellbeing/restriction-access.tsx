import { useState } from "react";
import { Btn, Label, Row } from "../hub/ui";
import { ActionSheet } from "../hub/action-sheet";
import { openRestrictionSettings, type UsageStatus } from "./usage";

export function RestrictionAccess({
  status,
}: {
  status: UsageStatus | null | undefined;
}) {
  const [confirm, setConfirm] = useState(false);
  if (!status?.restrictionSupported) return null;
  const access = status.restrictionConnected
    ? "Restriction access is on."
    : status.restrictionEnabled
      ? "Android is connecting restriction access."
      : "Restriction access is off.";
  return (
    <>
      <Label small>{access} Enable blocking on individual daily limits.</Label>
      <Btn
        icon="settings"
        title="Restriction access settings"
        onPress={() => setConfirm(true)}
      />
      {confirm && (
        <ActionSheet
          title="Restriction access"
          closeLabel="Close restriction access"
          onClose={() => setConfirm(false)}
        >
          <Label>
            Android Accessibility access lets Digital Wellbeing identify the
            foreground app by its package name and display a blocking screen
            when a daily rule you choose is reached.
          </Label>
          <Label small>
            Digital Wellbeing does not read screen content, perform taps, or
            send usage information off this device. You can turn off this access
            in Android Settings at any time.
          </Label>
          <Row>
            <Btn title="Cancel" onPress={() => setConfirm(false)} />
            <Btn
              primary
              title="Continue to Accessibility settings"
              onPress={async () => {
                if (!(await openRestrictionSettings()))
                  throw new Error(
                    "Open Android Settings, then Accessibility, and select Digital Wellbeing app limits.",
                  );
                setConfirm(false);
              }}
            />
          </Row>
        </ActionSheet>
      )}
    </>
  );
}
