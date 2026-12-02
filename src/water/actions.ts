import { preferences, type Preferences } from "./hydration";
import { randomUUID } from "expo-crypto";
import { clockTime } from "../hub/format-time";
import { mutateRows, write } from "../hub/storage";
import { dayKey } from "../reminders/model";

export function logWater(ml: number) {
  const now = new Date();
  return write([
    {
      kind: "water.drink",
      id: randomUUID(),
      updated: 0,
      deleted: false,
      value: {
        day: dayKey(now),
        time: clockTime(now.getHours(), now.getMinutes()),
        loggedAt: now.getTime(),
        ml,
      },
    },
  ]);
}

export function saveGoal(ml: number) {
  return write([
    {
      kind: "water.goal",
      id: "daily",
      updated: 0,
      deleted: false,
      value: { ml },
    },
  ]);
}

export function removeWaterRecord(
  kind: "water.drink" | "water.goal",
  id: string,
) {
  return mutateRows((rows) => {
    const record = rows.find(
      (row) => row.kind === kind && row.id === id && !row.deleted,
    );
    return record ? [{ ...record, deleted: true }] : [];
  });
}

export function updateWaterPreferences(
  update: (current: Preferences) => Preferences,
) {
  return mutateRows((rows) => [
    {
      kind: "water.preferences",
      id: "settings",
      updated: 0,
      deleted: false,
      value: update(preferences(rows)),
    },
  ]);
}
