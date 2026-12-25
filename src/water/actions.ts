import { successFeedback } from "../hub/haptics";
import { showToast } from "../hub/toast-store";
import { preferences, volume, type Preferences } from "./hydration";
import { summarizeWater } from "./model";
import { randomUUID } from "expo-crypto";
import { clockTime } from "../hub/format-time";
import { mutateRows, useHub, write } from "../hub/storage";
import { dayKey } from "../reminders/model";

export function logWater(ml: number) {
  const now = new Date();
  const id = randomUUID();
  return write([
    {
      kind: "water.drink",
      id,
      updated: 0,
      deleted: false,
      value: {
        day: dayKey(now),
        time: clockTime(now.getHours(), now.getMinutes()),
        loggedAt: now.getTime(),
        ml,
      },
    },
  ]).then(() => id);
}

/** Logs a drink, says so, and offers a way back from a mistaken tap. */
export async function logDrink(ml: number) {
  const today = dayKey(new Date());
  const before = summarizeWater(useHub.getState().rows, today);
  const id = await logWater(ml);
  const { unit } = preferences(useHub.getState().rows);
  const reached =
    !!before.goal && before.todayMl < before.goal && before.todayMl + ml >= before.goal;
  if (reached) successFeedback();
  showToast(
    reached
      ? "Daily water goal reached"
      : volume(ml, unit) + " " + unit + " added",
    { label: "Undo", onPress: () => removeWaterRecord("water.drink", id) },
  );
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
