import test from "node:test";
import assert from "node:assert/strict";
import {
  blankNote,
  parseLabels,
  queryNotes,
  type NoteRow,
} from "../src/notes/model";
import {
  convertLegacy,
  emptyDocument,
  linesOf,
  plainText,
  documentSchema,
} from "../src/notes/document";
import { DraftWriter } from "../src/notes/draft";
import { separateMedia, withMedia, type Attachment } from "../src/notes/media";
import { backupSchema, encodeBackup } from "../src/hub/backup";

test("notebook filters keep collections separate and pin before sorting", () => {
  const first: NoteRow = {
    kind: "notes.note",
    id: "d60d53a3-34d4-4cc0-8d11-c28429ec567e",
    deleted: false,
    updated: 10,
    value: {
      ...blankNote(),
      title: "Zulu",
      pinned: true,
      labels: parseLabels("#Travel, travel, Work"),
    },
  };
  const second: NoteRow = {
    ...first,
    id: "aa3f0658-d29d-412d-bc40-b10a96d7159e",
    value: { ...blankNote(), title: "Alpha", favorite: true },
  };
  const archive: NoteRow = {
    ...second,
    value: { ...second.value, state: "archive" },
  };
  const find = (
    collection: Parameters<typeof queryNotes>[1],
    q = "",
    label = "",
  ) =>
    queryNotes(
      [second, first, archive],
      collection,
      q,
      label,
      "Title A–Z",
      new Set([first.id]),
    );
  assert.deepEqual(find("All notes"), [first, second]);
  assert.deepEqual(find("Reminders", "TRAV", "work"), [first]);
  assert.deepEqual(find("Favorites"), [second]);
  assert.deepEqual(find("Archive"), [archive]);
  const backup = JSON.parse(encodeBackup([first]));
  assert.equal(backup.version, 8);
  assert.deepEqual(backupSchema.parse(backup).records, [first]);
  assert.equal(
    backupSchema.safeParse({ ...backup, version: 5 }).success,
    false,
  );
});
test("legacy notes convert marks, headings, lists and checkbox state without interpreting HTML", () => {
  const text =
    "# Trip\n## Friday\n**Pack** and *walk*\n- [ ] tent\n- [x] map\n- lunch\n2. Book\n\n<em>literal</em>";
  const body = convertLegacy(text);
  assert.deepEqual(documentSchema.parse(body), body);
  assert.deepEqual(linesOf(body).slice(3, 7), [
    { text: "tent", checked: false },
    { text: "map", checked: true },
    { text: "lunch", prefix: "• " },
    { text: "Book", prefix: "2. " },
  ]);
  assert.equal(
    plainText(body),
    "Trip\nFriday\nPack and walk\ntent\nmap\nlunch\nBook\n\n<em>literal</em>",
  );
  assert.deepEqual(
    body.content.slice(0, 2).map((b) => b.type),
    ["heading", "heading"],
  );
  assert.deepEqual(body.content[2].content?.[0], {
    type: "text",
    text: "Pack",
    marks: [{ type: "bold" }],
  });
});
test("legacy notes keep list restarts, skipped numbers and plain separators", () => {
  const body = convertLegacy("1. A\n4. B\n5. C\n9. D\n1. E\n***\n___\n~~~~");
  assert.deepEqual(documentSchema.parse(body), body);
  assert.deepEqual(linesOf(body).map(({prefix, text}) => (prefix ?? "") + text),
    ["1. A", "4. B", "5. C", "9. D", "1. E", "***", "___", "~~~~"]);
  assert.equal(body.content[1].content?.length, 2);
});

test("old backups preserve timestamps and associations across conversion and re-export", () => {
  const note = mediaNote([picture]);
  const old = {
    ...note,
    value: { ...note.value, body: "**Bold**\n- [x] Done" },
  };
  const file = backupSchema.parse({
    app: "minimal-productivity-hub",
    version: 7,
    records: [old],
  });
  const upgraded = backupSchema.parse(JSON.parse(encodeBackup(file.records)));
  assert.equal(upgraded.version, 8);
  assert.deepEqual(upgraded.records, [
    { ...note, value: { ...note.value, body: convertLegacy(old.value.body) } },
  ]);
});
test("only supported editor nodes and valid checklist states are accepted", () => {
  assert.ok(documentSchema.safeParse(emptyDocument(true)).success);
  for (const node of [
    { type: "html", text: "<img>" },
    {
      type: "paragraph",
      content: [
        {
          type: "text",
          text: "bad",
          marks: [{ type: "link", attrs: { href: "file:" } }],
        },
      ],
    },
    {
      type: "taskList",
      content: [
        {
          type: "taskItem",
          attrs: { checked: 1 },
          content: [{ type: "paragraph" }],
        },
      ],
    },
  ])
    assert.equal(
      documentSchema.safeParse({ type: "doc", content: [node] }).success,
      false,
    );
});
test("autosave retries failed writes and preserves edits received during a write", async () => {
  let release!: () => void;
  let calls = 0;
  const written: unknown[] = [];
  const writer = new DraftWriter(
    async (patch) => {
      calls++;
      if (calls === 1) throw Error("disk unavailable");
      if (calls === 2)
        await new Promise<void>((r) => {
          release = r;
        });
      written.push(patch);
    },
    () => {},
  );
  writer.change({ title: "A" });
  await assert.rejects(writer.flush());
  const save = writer.flush();
  writer.change({ title: "B", body: convertLegacy("second edit") });
  release();
  await save;
  await writer.flush();
  assert.deepEqual(written, [
    { title: "A" },
    { title: "B", body: convertLegacy("second edit") },
  ]);
});

const picture: Attachment = {
  id: "23f789f4-99cb-43d6-8571-b9c604f80299",
  kind: "image",
  mime: "image/png",
  data: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=",
};
const recording: Attachment = {
  id: "11872063-215a-48e3-b46a-8424fe558d85",
  kind: "voice",
  mime: "audio/mp4",
  ms: 1500,
  data: Buffer.from("0000ftypM4A ").toString("base64"),
};
const drawing: Attachment = {
  id: "de3522cc-b593-48ea-9c82-db3b714eb266",
  kind: "drawing",
  strokes: [
    {
      ink: "ocean",
      points: [
        [0, 0],
        [600, 440],
      ],
    },
    { ink: "eraser", points: [[10, 5]] },
  ],
};
function mediaNote(items: Attachment[]): NoteRow {
  return {
    kind: "notes.note",
    id: "f19becf3-7999-401b-9b7c-81da8c7dde30",
    updated: 200,
    deleted: false,
    value: { ...blankNote(), attachments: items },
  };
}
test("media payloads leave the hub snapshot and rejoin the same note in version 8 backups", async () => {
  const full = mediaNote([drawing, recording, picture]);
  const { row, writes } = separateMedia(full);
  assert.equal(writes.size, 2);
  assert.equal(JSON.stringify(row).includes(picture.data!), false);
  assert.throws(() => encodeBackup([row]));
  const hydrated = await withMedia(row, async (note, id) => {
    assert.equal(note, full.id);
    return writes.get(id)!;
  });
  const file = JSON.parse(encodeBackup([hydrated]));
  assert.equal(file.version, 8);
  assert.deepEqual(backupSchema.parse(file).records, [full]);
  assert.equal(backupSchema.safeParse({ ...file, version: 6 }).success, false);
  assert.equal(
    backupSchema.safeParse({ ...file, records: [row] }).success,
    false,
  );
});
test("text edits and Trash retain media, removal and permanent erase clean up payloads", () => {
  const { row } = separateMedia(mediaNote([picture, recording]));
  if (row.kind !== "notes.note") throw Error();
  const trash: NoteRow = {
    ...row,
    value: { ...row.value, title: "Test", state: "trash" },
  };
  const changes = separateMedia(trash, row);
  assert.equal(changes.writes.size, 0);
  assert.equal(changes.remove.size, 0);
  const removed = separateMedia(
    {
      ...row,
      value: { ...row.value, attachments: row.value.attachments?.slice(1) },
    },
    row,
  );
  assert.deepEqual([...removed.remove], [picture.id]);
  const erased = separateMedia(
    { ...row, value: blankNote(), deleted: true },
    trash,
  );
  assert.deepEqual([...erased.remove], [picture.id, recording.id]);
  assert.throws(() => separateMedia(row));
});
test("a backup rejects duplicate media, mismatched types, invalid strokes and deleted payloads", () => {
  const file = JSON.parse(encodeBackup([mediaNote([picture])]));
  const bad = [
    mediaNote([picture, picture]),
    mediaNote([{ ...picture, data: recording.data }]),
    mediaNote([{ ...recording, ms: 0 }]),
    mediaNote([
      { ...drawing, strokes: [{ ink: "ocean", points: [[601, 0]] }] },
    ]),
    { ...mediaNote([recording]), deleted: true },
  ];
  for (const row of bad)
    assert.equal(
      backupSchema.safeParse({ ...file, records: [row] }).success,
      false,
    );
});
