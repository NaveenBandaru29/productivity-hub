import { financeRecords, isLegacyEntry } from "../expenses/records";
import { completeMedia } from "../notes/media";
import { noteRecord, sorts } from "../notes/model";
import { z } from "zod";
import { timeFormats } from "./format-time";
import { wellbeingRecords } from "../wellbeing/records";
import {
  seriesSchema,
  eventSchema,
  timeSchema,
  eventKey,
} from "../reminders/model";
import { waterRecords } from "../water/model";
import { stepRecords } from "../steps/model";
import { todoRecords } from "../todo/model";
import { pomodoroRecords } from "../pomodoro/model";
import { plannerRecords } from "../planner/model";
const layout = z.object({
  widgets: z.array(z.string()).refine((a) => new Set(a).size === a.length),
  hidden: z.array(z.string()),
});
export const settingsSchema = z.discriminatedUnion("key", [
  z.object({
    key: z.literal("appearance"),
    mode: z.enum(["system", "light", "dark"]),
    accent: z.string().regex(/^#[0-9a-f]{6}$/i),
  }),
  z.object({ key: z.literal("dashboard"), ...layout.shape }),
  z.object({
    key: z.literal("notesLayout"),
    view: z.enum(["grid", "list"]),
    sort: z.enum(sorts),
  }),
  z.object({ key: z.literal("appsLayout"), view: z.enum(["cards", "grid"]) }),
  z.object({ key: z.literal("morning"), time: timeSchema }),
  z.object({ key: z.literal("timeFormat"), format: z.enum(timeFormats) }),
]);
const base = {
  id: z.string().min(1),
  updated: z.number().int().nonnegative(),
  deleted: z.boolean(),
};
export const recordSchema = z
  .discriminatedUnion("kind", [
    ...wellbeingRecords,
    ...waterRecords,
    ...stepRecords,
    ...todoRecords,
    ...pomodoroRecords,
    ...plannerRecords,
    ...financeRecords,
    noteRecord,
    z.object({
      ...base,
      kind: z.literal("reminders.series"),
      value: seriesSchema,
    }),
    z.object({
      ...base,
      kind: z.literal("reminders.event"),
      value: eventSchema,
    }),
    z.object({
      ...base,
      kind: z.literal("reminders.list"),
      value: z.object({ name: z.string().trim().min(1) }),
    }),
    z.object({
      ...base,
      kind: z.literal("hub.setting"),
      value: settingsSchema,
    }),
  ])
  .refine((row) => {
    switch (row.kind) {
      case "wellbeing.preferences":
        return row.id === "settings";
      case "wellbeing.binding":
        return row.id === row.value.ruleId;
      case "wellbeing.focusBinding":
      case "wellbeing.focusSchedule":
      case "wellbeing.focusSession":
      case "wellbeing.goal":
      case "wellbeing.limitGroup":
      case "wellbeing.limit":
        return row.id === row.value.id;
      case "reminders.series":
        return row.id === row.value.id;
      case "reminders.event":
        return row.id === eventKey(row.value.series, row.value.original);
      case "hub.setting":
        return row.id === row.value.key;
      case "pomodoro.settings":
        return row.id === "settings";
      case "pomodoro.timer":
        return row.id === "current";
      case "expenses.preferences":
        return row.id === "settings";
      case "expenses.account":
      case "expenses.category":
        return row.id === row.value.id;
      case "planner.day":
        return row.id === row.value.date;
      case "steps.day":
        return row.id === row.value.day;
      case "notes.note":
      case "water.drink":
      case "water.goal":
      case "water.preferences":
      case "steps.goal":
      case "reminders.list":
      case "todo.task":
      case "todo.list":
      case "pomodoro.session":
      case "expenses.entry":
      case "planner.event":
        return true;
    }
  });
export type Row = z.infer<typeof recordSchema>;
export type Setting = z.infer<typeof settingsSchema>;
export type AppsLayout = Extract<Setting, { key: "appsLayout" }>["view"];
function portable(row: Row) {
  // The running Pomodoro timer belongs to this device.
  if (row.kind === "pomodoro.timer") return false;
  return (
    !row.kind.startsWith("wellbeing.") ||
    row.kind === "wellbeing.goal" ||
    row.kind === "wellbeing.limit" ||
    row.kind === "wellbeing.focusSchedule" ||
    row.kind === "wellbeing.limitGroup"
  );
}
export const backupSchema = z
  .object({
    app: z.literal("minimal-productivity-hub"),
    version: z.union([
      z.literal(1),
      z.literal(2),
      z.literal(3),
      z.literal(4),
      z.literal(5),
      z.literal(6),
      z.literal(7),
      z.literal(8),
      z.literal(9),
      z.literal(10),
      z.literal(11),
      z.literal(12),
      z.literal(13),
      z.literal(14),
    ]),
    records: z.array(recordSchema),
  })
  .refine(
    (b) =>
      b.records.every(
        (r) =>
          portable(r) &&
          (b.version >= 14 || !r.kind.startsWith("steps.")) &&
          (b.version >= 9 || !r.kind.startsWith("todo.")) &&
          (b.version >= 10 || !r.kind.startsWith("pomodoro.")) &&
          (b.version >= 11 || !r.kind.startsWith("planner.")) &&
          (b.version >= 13 ||
            !r.kind.startsWith("expenses.") ||
            r.kind === "expenses.entry") &&
          (b.version >= 12 || r.kind !== "expenses.entry") &&
          completeMedia(r) &&
          (b.version >= 7 ||
            r.kind !== "notes.note" ||
            !r.value.attachments?.length) &&
          (b.version >= 6 ||
            (r.kind !== "notes.note" &&
              !(r.kind === "hub.setting" && r.value.key === "notesLayout"))) &&
          (b.version >= 5 || r.kind !== "water.preferences") &&
          (b.version >= 4 || !r.kind.startsWith("water.")) &&
          (b.version >= 2 || !r.kind.startsWith("wellbeing.")) &&
          (b.version >= 3 || r.kind !== "wellbeing.limitGroup"),
      ),
    "Unexpected module or device-only record",
  )
  .refine(
    (b) =>
      new Set(b.records.map((r) => r.kind + ":" + r.id)).size ===
      b.records.length,
    "Duplicate record in backup",
  );
export function encodeBackup(records: Row[]) {
  if (!records.every(completeMedia))
    throw Error("Load note attachments before exporting.");
  const hasNotes = records.some((row) => row.kind === "notes.note");
  return JSON.stringify(
    {
      app: "minimal-productivity-hub",
      // Version 14 adds step totals and the step goal. Version 13 adds finance
      // accounts, categories, preferences and the new entry shape; a store of
      // upgraded entries always needs it.
      version: records.some((r) => r.kind.startsWith("steps."))
        ? 14
        : records.some(
        (r) =>
          r.kind.startsWith("expenses.") &&
          (r.kind !== "expenses.entry" || !isLegacyEntry(r.value)),
      )
        ? 13
        : records.some((r) => r.kind === "expenses.entry")
        ? 12
        : records.some((r) => r.kind.startsWith("planner."))
        ? 11
        : records.some((r) => r.kind.startsWith("pomodoro.") && portable(r))
        ? 10
        : records.some((r) => r.kind.startsWith("todo."))
        ? 9
        : hasNotes
        ? 8
        : records.some(
              (r) => r.kind === "hub.setting" && r.value.key === "notesLayout",
            )
          ? 6
          : records.some((r) => r.kind === "water.preferences")
            ? 5
            : records.some((r) => r.kind.startsWith("water."))
              ? 4
              : 3,
      records: records.filter(portable),
    },
    null,
    2,
  );
}
