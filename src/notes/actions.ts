import { convertLegacy, plainText } from "./document";
import { loadMedia } from "../hub/database";
import { withMedia } from "./media";
import { randomUUID } from "expo-crypto";
import { mutateRows, useHub } from "../hub/storage";
import type { Row } from "../hub/backup";
import { blankNote, titleOf, type Note, type NoteRow } from "./model";
import { selectReminders, seriesRow } from "../reminders/records";
import { itemAt } from "../reminders/model";

export const newId = () => randomUUID();
export function noteRow(id: string, value: Note): NoteRow {
  return { id, kind: "notes.note", value, updated: 0, deleted: false };
}
function existing(rows: Row[], id: string) {
  return rows.find((r): r is NoteRow => r.kind === "notes.note" && r.id === id);
}
export function persistNote(id: string, original: Note, patch: Partial<Note>) {
  return mutateRows((rows) => {
    const old = existing(rows, id);
    if (old?.deleted || old?.value.state === "trash")
      throw Error("This note is in Trash or has been deleted.");
    const value = { ...(old?.value ?? original), ...patch };
    if (
      !old &&
      !value.title.trim() &&
      !plainText(value.body).trim() &&
      !value.attachments?.length
    )
      return [];
    return [noteRow(id, value)];
  });
}
export async function duplicateNote(id: string) {
  const copyId = newId();
  const original = existing(useHub.getState().rows, id);
  if (!original || original.deleted)
    throw Error("This note is no longer available.");
  const full = await withMedia(original, loadMedia);
  if (full.kind !== "notes.note") throw Error("Invalid note.");
  const copies = full.value.attachments?.map((a) => ({ ...a, id: newId() }));
  await mutateRows((rows) => {
    const source = existing(rows, id);
    if (!source || source.deleted || source.value.state === "trash")
      throw Error("This note is no longer available.");
    if (source.updated !== original.updated)
      throw Error("This note changed. Please copy it again.");
    return [
      noteRow(copyId, {
        ...source.value,
        ...(copies && { attachments: copies }),
        title: titleOf(source.value) + " (copy)",
        labels: [...source.value.labels],
        state: "active",
        trashedFrom: "active",
        created: Date.now(),
      }),
    ];
  });
  return copyId;
}

export function moveNote(
  id: string,
  action: "archive" | "trash" | "restore" | "erase",
) {
  return mutateRows((rows) => {
    const old = existing(rows, id);
    if (!old || old.deleted) return [];
    const value = { ...old.value };
    if (action === "restore")
      value.state = value.state === "trash" ? value.trashedFrom : "active";
    if (action === "archive") value.state = "archive";
    if (action === "trash" && value.state !== "trash") {
      value.trashedFrom = value.state;
      value.state = "trash";
    }
    if (action === "erase" && value.state !== "trash")
      throw Error("Move this note to Trash first.");
    const changes: Row[] = [
      action === "erase"
        ? {
            ...noteRow(id, { ...blankNote(), created: old.value.created }),
            deleted: true,
          }
        : noteRow(id, value),
    ];
    if (action === "trash" || action === "erase")
      changes.push(...removeLinkedReminder(rows, id));
    return changes;
  });
}
function removeLinkedReminder(rows: Row[], id: string) {
  return rows
    .filter(
      (r) =>
        !r.deleted &&
        ((r.kind === "reminders.series" && r.id === id) ||
          (r.kind === "reminders.event" && r.value.series === id)),
    )
    .map((r) => ({ ...r, deleted: true }));
}
// The one-time reminder shares the note UUID and is editable from the hub's Reminders app.
export function setNoteReminder(
  id: string,
  when: { date: string; time: string } | null,
) {
  return mutateRows((rows) => {
    const note = existing(rows, id);
    if (!note || note.deleted || note.value.state === "trash")
      throw Error("Save a note before adding a reminder.");
    const changes = removeLinkedReminder(rows, id);
    if (!when) return changes;
    return [
      ...changes.filter((r) => r.kind !== "reminders.series"),
      seriesRow({
        id,
        rule: { kind: "once" },
        end: null,
        details: {
          ...when,
          title: titleOf(note.value),
          note: "From Notes",
          list: null,
          star: false,
        },
      }),
    ];
  });
}
export function linkedReminders(rows: Row[]) {
  const { series, events } = selectReminders(rows);
  return new Map(
    series.flatMap((s) => {
      const item = itemAt(s, s.details.date, events);
      return item && !item.event?.completed
        ? [[s.id, item.details] as const]
        : [];
    }),
  );
}
export function addSamples() {
  return mutateRows((rows) => {
    if (rows.some((r) => r.kind === "notes.note")) return [];
    const make = (patch: Partial<Note>) =>
      noteRow(newId(), { ...blankNote(), ...patch });
    return [
      make({
        title: "Saturday market",
        body: convertLegacy(
          "- [ ] Pick up sourdough\n- [ ] Look for fresh basil",
        ),
        labels: ["weekend"],
        color: "Sage",
        pinned: true,
      }),
      make({
        title: "A thought for the walk home",
        body: convertLegacy(
          "Take the longer route by the lake while the evenings are still bright.",
        ),
        labels: ["outside"],
        color: "Sky",
        quick: true,
      }),
      make({
        title: "Reading notebook",
        body: convertLegacy(
          "# The next chapter\nWhat makes a place feel like home? Keep a line from each book that answers this.",
        ),
        labels: ["reading"],
        color: "Apricot",
      }),
    ];
  });
}
