import {
  financeMigration,
  financeTables,
  isLegacyEntry,
} from "../expenses/records";
import { separateMedia } from "../notes/media";
import { noteMigration, noteTables } from "../notes/model";
import * as SQLite from "expo-sqlite";
import { type Row, recordSchema } from "./backup";
import { reminderMigration, reminderTables } from "../reminders/migration";
import { wellbeingMigration, wellbeingTables } from "../wellbeing/records";
import { waterMigration, waterTables } from "../water/model";
import { stepMigration, stepTables } from "../steps/model";
import { todoMigration, todoTables } from "../todo/model";
import { pomodoroMigration, pomodoroTables } from "../pomodoro/model";
import { plannerMigration, plannerTables } from "../planner/model";
let ready: Promise<SQLite.SQLiteDatabase> | undefined;

async function openDatabase() {
  const db = await SQLite.openDatabaseAsync("productivity-hub.db");
  try {
    await db.execAsync(
      "PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS hub_settings (id TEXT PRIMARY KEY, updated INTEGER NOT NULL, body TEXT NOT NULL);" +
        reminderMigration +
        wellbeingMigration +
        waterMigration +
        stepMigration +
        todoMigration +
        pomodoroMigration +
        plannerMigration +
        financeMigration +
        noteMigration +
        "CREATE TABLE IF NOT EXISTS notes_media (note TEXT, asset TEXT, part INTEGER, data TEXT NOT NULL, PRIMARY KEY(note,asset,part));",
    );
    return db;
  } catch (error) {
    await db.closeAsync();
    throw error;
  }
}

function database() {
  return (ready ??= openDatabase().catch((error) => {
    ready = undefined;
    throw error;
  }));
}

const tables = {
  "hub.setting": "hub_settings",
  ...reminderTables,
  ...wellbeingTables,
  ...waterTables,
  ...stepTables,
  ...todoTables,
  ...pomodoroTables,
  ...plannerTables,
  ...financeTables,
  ...noteTables,
} as const;

export async function loadRecords() {
  const db = await database();
  const rows = await db.getAllAsync<{ body: string }>(
    Object.values(tables)
      .map((t) => "SELECT body FROM " + t)
      .join(" UNION ALL "),
  );
  const migrated: Row[] = [];
  const records = rows.map(({ body }) => {
    const raw = JSON.parse(body);
    const row = recordSchema.parse(raw);
    if (
      (row.kind === "notes.note" && typeof raw.value.body === "string") ||
      // Version 12 expenses are rewritten once in the version 13 entry shape.
      (row.kind === "expenses.entry" && isLegacyEntry(raw.value))
    )
      migrated.push(row);
    return row;
  });
  if (migrated.length)
    await db.withExclusiveTransactionAsync(async (tx) => {
      for (const row of migrated)
        await tx.runAsync(
          "UPDATE " + tables[row.kind] + " SET body=? WHERE id=? AND updated=?",
          JSON.stringify(row),
          row.id,
          row.updated,
        );
    });
  return records;
}
export async function loadMedia(note: string, id: string) {
  const db = await database();
  const chunks = await db.getAllAsync<{ data: string }>(
    "SELECT data FROM notes_media WHERE note=? AND asset=? ORDER BY part",
    note,
    id,
  );
  if (!chunks.length) throw Error("Attachment unavailable on this device.");
  return chunks.map((c) => c.data).join("");
}
export async function saveRecords(valid: Row[], importing: boolean) {
  const db = await database();
  await db.withExclusiveTransactionAsync(async (tx) => {
    for (const row of valid) {
      const table = tables[row.kind];
      if (row.kind === "wellbeing.focusSession" && row.deleted) {
        await tx.runAsync(
          "DELETE FROM wellbeing_focus_sessions WHERE id=?",
          row.id,
        );
        continue;
      }
      const previous = await tx.getFirstAsync<{
        updated: number;
        body?: string;
      }>(
        "SELECT updated" +
          (row.kind === "notes.note" ? ",body" : "") +
          " FROM " +
          table +
          " WHERE id=?",
        row.id,
      );
      if (importing && previous && previous.updated >= row.updated) continue;
      const media = separateMedia(
        row,
        previous?.body ? JSON.parse(previous.body) : undefined,
      );
      for (const id of [...media.remove, ...media.writes.keys()])
        await tx.runAsync(
          "DELETE FROM notes_media WHERE note=? AND asset=?",
          row.id,
          id,
        );
      // Keep individual rows below Android cursor window limits.
      const chunk = 512 * 1024;
      for (const [id, data] of media.writes)
        for (let i = 0; i < data.length; i += chunk)
          await tx.runAsync(
            "INSERT INTO notes_media VALUES(?,?,?,?)",
            row.id,
            id,
            i,
            data.slice(i, i + chunk),
          );
      const updated = importing
        ? row.updated
        : Math.max(Date.now(), (previous?.updated ?? 0) + 1);
      await tx.runAsync(
        "INSERT OR REPLACE INTO " + table + " (id,updated,body) VALUES (?,?,?)",
        row.id,
        updated,
        JSON.stringify({ ...media.row, updated }),
      );
    }
  });
}
