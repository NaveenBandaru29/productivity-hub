import test from "node:test";
import assert from "node:assert/strict";
import {
  blankNote,
  parseLabels,
  queryNotes,
  type NoteRow,
} from "../src/notes/model";
import { applyFormat, toggleCheck } from "../src/notes/formatting";
import { DraftWriter } from "../src/notes/draft";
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
  assert.equal(backup.version, 6);
  assert.deepEqual(backupSchema.parse(backup).records, [first]);
  assert.equal(
    backupSchema.safeParse({ ...backup, version: 5 }).success,
    false,
  );
});
test("formatting respects selected lines and toggles individual checks", () => {
  assert.equal(applyFormat("one two", 4, 7, "Bold"), "one **two**");
  assert.equal(applyFormat("one", 0, 3, "Italic"), "*one*");
  assert.equal(
    applyFormat("a\nb\nc", 0, 3, "Checklist"),
    "- [ ] a\n- [ ] b\nc",
  );
  assert.equal(toggleCheck("- [ ] a\n- [ ] b", 1), "- [ ] a\n- [x] b");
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
  writer.change({ title: "B", body: "second edit" });
  release();
  await save;
  await writer.flush();
  assert.deepEqual(written, [
    { title: "A" },
    { title: "B", body: "second edit" },
  ]);
});
