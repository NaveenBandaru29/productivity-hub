import { askAccess } from "../hub/access";
import { askPermission } from "../hub/ask-permission";
import { stepCounter } from "./native";

/** Asks for Android's permission to count. True once it is there. */
export async function askToCountSteps() {
  const counter = stepCounter;
  if (!counter) return true;
  return askAccess({
    title: "Count your steps",
    icon: "steps",
    steps: [
      {
        id: "activity",
        icon: "steps",
        title: "Physical activity",
        why: "Lets your phone count while you carry it, even with the app closed. Totals stay on this device.",
        granted: async () => (await counter.getPermission()).granted,
        allow: () => askPermission(() => counter.requestPermission()),
      },
    ],
  });
}
