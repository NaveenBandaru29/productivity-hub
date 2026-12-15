import {
  convertLegacy,
  documentSchema,
  emptyDocument,
  plainText,
} from "./document";
import { attachments, mediaNames } from "./media";
import { z } from "zod";
import type { Row } from "../hub/backup";

export const colors = [
  "Paper",
  "Lemon",
  "Sage",
  "Sky",
  "Rose",
  "Lilac",
  "Apricot",
] as const;
export const sorts = ["Recently edited", "Newest first", "Title A–Z"] as const;
export const collections = [
  "All notes",
  "Quick Thoughts",
  "Pinned",
  "Favorites",
  "Reminders",
  "Archive",
  "Trash",
] as const;
export type Collection = (typeof collections)[number];
export type Sort = (typeof sorts)[number];
const stamp = z.number().int().nonnegative();
const noteSchema = z.object({
  attachments: attachments.optional(),
  title: z.string(),
  body: z.union([documentSchema, z.string().transform(convertLegacy)]),
  labels: z.array(z.string()),
  color: z.enum(colors),
  pinned: z.boolean(),
  favorite: z.boolean(),
  state: z.enum(["active", "archive", "trash"]),
  quick: z.boolean(),
  created: stamp,
  trashedFrom: z.enum(["active", "archive"]).default("active"),
});
export type Note = z.infer<typeof noteSchema>;
export const noteRecord = z.object({
  kind: z.literal("notes.note"),
  id: z.string().uuid(),
  updated: stamp,
  deleted: z.boolean(),
  value: noteSchema,
});
export type NoteRow = z.infer<typeof noteRecord>;
export const noteTables = { "notes.note": "notes_entries" } as const;
export const noteMigration =
  "CREATE TABLE IF NOT EXISTS notes_entries (id TEXT PRIMARY KEY, updated INTEGER NOT NULL, body TEXT NOT NULL);";
export function blankNote(): Note {
  return {
    title: "",
    body: emptyDocument(),
    labels: [],
    color: "Paper",
    pinned: false,
    favorite: false,
    state: "active",
    quick: false,
    created: Date.now(),
    trashedFrom: "active",
  };
}
export function parseLabels(text: string) {
  return [
    ...new Set(
      text
        .split(/[,\n]/)
        .map((part) => part.trim().replace(/^#+/, "").trim().toLowerCase())
        .filter(Boolean),
    ),
  ];
}
export function titleOf(note: Note) {
  return (
    note.title.trim() ||
    plainText(note.body)
      .split("\n")
      .find((line) => line.trim())
      ?.trim() ||
    (note.attachments?.length
      ? mediaNames[note.attachments[0].kind]
      : "Untitled note")
  );
}
export function notesIn(rows: Row[]) {
  return rows.filter(
    (r): r is NoteRow => r.kind === "notes.note" && !r.deleted,
  );
}
export function queryNotes(
  notes: NoteRow[],
  collection: Collection,
  query: string,
  label: string,
  sort: Sort,
  reminded: Set<string>,
) {
  const needle = query.toLowerCase().trim();
  return notes
    .filter(({ id, value: n }) => {
      const state =
        collection === "Archive"
          ? "archive"
          : collection === "Trash"
            ? "trash"
            : "active";
      if (n.state !== state || (label && !n.labels.includes(label)))
        return false;
      if (
        (collection === "Pinned" && !n.pinned) ||
        (collection === "Favorites" && !n.favorite) ||
        (collection === "Quick Thoughts" && !n.quick) ||
        (collection === "Reminders" && !reminded.has(id))
      )
        return false;
      return (
        !needle ||
        [
          n.title,
          plainText(n.body),
          ...n.labels,
          ...(n.attachments ?? []).map((a) => mediaNames[a.kind]),
        ].some((s) => s.toLowerCase().includes(needle))
      );
    })
    .sort(
      (a, b) =>
        Number(b.value.pinned) - Number(a.value.pinned) ||
        (sort === "Title A–Z"
          ? titleOf(a.value).localeCompare(titleOf(b.value))
          : sort === "Newest first"
            ? b.value.created - a.value.created
            : b.updated - a.updated) ||
        a.id.localeCompare(b.id),
    );
}
export function noteTint(color: Note["color"], dark: boolean, paper: string) {
  if (color === "Paper") return paper;
  const shades = {
    Lemon: ["#FFF6B9", "#4C411C"],
    Rose: ["#F6E2DE", "#482F2D"],
    Sage: ["#E5EFE4", "#26372D"],
    Apricot: ["#FAEBDD", "#3C3028"],
    Lilac: ["#ECE8F6", "#322E40"],
    Sky: ["#E3EFF6", "#263541"],
  };
  return shades[color][dark ? 1 : 0];
}
