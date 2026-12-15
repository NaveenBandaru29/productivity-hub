import { z } from "zod";
import type { Row } from "../hub/backup";

export const maxBytes = 12 * 1024 * 1024;
const id = z.string().uuid();
const point = z.tuple([z.number().min(0).max(600), z.number().min(0).max(440)]);
export const stroke = z.object({
  ink: z.enum(["graphite", "ocean", "berry", "eraser"]),
  points: z.array(point).min(1),
});
export type Stroke = z.infer<typeof stroke>;
const data = z
  .string()
  .min(16)
  .max((maxBytes / 3) * 4)
  .refine(
    (text) =>
      text.length % 4 === 0 &&
      !/[^a-zA-Z0-9+/]/.test(text.replace(/={1,2}$/, "")),
    "Invalid attachment encoding",
  )
  .optional();

export const attachment = z
  .discriminatedUnion("kind", [
    z.object({
      kind: z.literal("drawing"),
      id,
      strokes: z.array(stroke).min(1),
    }),
    z.object({
      kind: z.literal("image"),
      id,
      mime: z.enum(["image/jpeg", "image/png", "image/webp"]),
      data,
    }),
    z.object({
      kind: z.literal("voice"),
      id,
      mime: z.enum(["audio/mp4", "audio/webm"]),
      ms: z.number().int().positive(),
      data,
    }),
  ])
  .refine((a) => {
    if (a.kind === "drawing" || !a.data) return true;
    switch (a.mime) {
      case "image/jpeg":
        return a.data.startsWith("/9j/");
      case "image/png":
        return a.data.startsWith("iVBORw0KGgo");
      case "image/webp":
        return (
          a.data.startsWith("UklGR") &&
          atob(a.data.slice(0, 16)).slice(8) === "WEBP"
        );
      case "audio/mp4":
        return atob(a.data.slice(0, 16)).slice(4, 8) === "ftyp";
      case "audio/webm":
        return a.data.startsWith("GkXf");
    }
  }, "Attachment contents do not match the file type.");
export type Attachment = z.infer<typeof attachment>;
export type Drawing = Extract<Attachment, { kind: "drawing" }>;
export type Voice = Extract<Attachment, { kind: "voice" }>;
export const attachments = z
  .array(attachment)
  .refine(
    (items) => new Set(items.map((a) => a.id)).size === items.length,
    "Duplicate attachment",
  );
export const mediaNames = {
  drawing: "Drawing",
  voice: "Voice note",
  image: "Image",
};

export function completeMedia(row: Row) {
  return (
    row.kind !== "notes.note" ||
    !row.value.attachments?.length ||
    (!row.deleted &&
      row.value.attachments.every((a) => a.kind === "drawing" || !!a.data))
  );
}

export type LoadMedia = (note: string, id: string) => Promise<string>;
export async function withMedia(row: Row, load: LoadMedia): Promise<Row> {
  if (row.kind !== "notes.note" || !row.value.attachments?.length) return row;
  const items = await Promise.all(
    row.value.attachments.map(async (a) =>
      a.kind === "drawing" || a.data
        ? a
        : { ...a, data: await load(row.id, a.id) },
    ),
  );
  return { ...row, value: { ...row.value, attachments: items } };
}

// Both stores update the note and its payloads in a single transaction.
// Ordinary text edits carry only metadata, so existing binaries stay untouched.
export function separateMedia(row: Row, previous?: Row) {
  const writes = new Map<string, string>();
  const remove = new Set<string>();
  if (row.kind !== "notes.note") return { row, writes, remove };
  if (previous?.kind === "notes.note")
    for (const a of previous.value.attachments ?? [])
      if (a.kind !== "drawing") remove.add(a.id);
  if (row.deleted || !row.value.attachments?.length)
    return { row, writes, remove };
  const items = row.value.attachments.map((a) => {
    if (a.kind === "drawing") return a;
    const { data, ...meta } = a;
    if (!remove.delete(a.id) && !data) throw Error("Missing note attachment.");
    if (data) writes.set(a.id, data);
    return meta;
  });
  return {
    row: { ...row, value: { ...row.value, attachments: items } },
    writes,
    remove,
  };
}
