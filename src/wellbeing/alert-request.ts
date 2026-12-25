import { askForAlerts } from "../hub/alert-access";

export type WellbeingAlert = "warnings" | "sessionAlerts";

export const askForWellbeingAlerts = (kind: WellbeingAlert) =>
  kind === "warnings"
    ? askForAlerts({
        title: "Get limit notifications",
        why: "Tell you when a daily limit is close or reached.",
        // Sent when usage is measured, not at a set time.
        timed: false,
      })
    : askForAlerts({
        title: "Get focus alerts",
        why: "Tell you when a focus session starts or ends.",
      });
