import { write } from "../hub/storage";

export function saveStepGoal(steps: number) {
  return write([
    {
      kind: "steps.goal",
      id: "daily",
      updated: 0,
      deleted: false,
      value: { steps },
    },
  ]);
}
