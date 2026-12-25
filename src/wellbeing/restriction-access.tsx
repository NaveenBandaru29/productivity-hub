import { Btn, Label } from "../hub/ui";
import { askForBlocking, blockingNeeds } from "./access";
import type { UsageStatus } from "./usage";

/** Whether blocking can work on this device, with the way to set it up or review it. */
export function RestrictionAccess({
  status,
}: {
  status: UsageStatus | null | undefined;
}) {
  if (!status?.restrictionSupported) return null;
  const needs = blockingNeeds(status);
  return (
    <>
      <Label small>
        {needs.length
          ? "Blocking still needs: " + needs.join(", ") + "."
          : "Blocking access is on. Enable blocking on individual daily limits."}
      </Label>
      <Btn
        icon="settings"
        title={needs.length ? "Set up blocking" : "Blocking access settings"}
        onPress={() => askForBlocking(status, { review: true })}
      />
    </>
  );
}
