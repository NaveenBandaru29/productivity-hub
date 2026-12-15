import { separateMedia } from "../notes/media";
import { type Row, recordSchema } from "./backup";
function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("minimal-productivity-hub", 3);
    open.onupgradeneeded = (event) => {
      if (event.oldVersion < 1)
        open.result.createObjectStore("records", { keyPath: ["kind", "id"] });
      if (event.oldVersion < 2) open.result.createObjectStore("media");
      const cursor = open.transaction!.objectStore("records").openCursor();
      cursor.onsuccess = () => {
        const current = cursor.result;
        if (!current) return;
        const raw = current.value;
        if (raw.kind === "notes.note" && typeof raw.value.body === "string")
          current.update(recordSchema.parse(raw));
        current.continue();
      };
    };
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
}
export async function loadRecords(): Promise<Row[]> {
  const db = await database();
  try {
    const rows = await new Promise<unknown[]>((resolve, reject) => {
      const req = db.transaction("records").objectStore("records").getAll();
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return rows.map((row) => recordSchema.parse(row));
  } finally {
    db.close();
  }
}
export async function loadMedia(note: string, id: string): Promise<string> {
  const db = await database();
  try {
    return await new Promise<string>((resolve, reject) => {
      const req = db.transaction("media").objectStore("media").get([note, id]);
      req.onsuccess = () =>
        req.result
          ? resolve(req.result)
          : reject(Error("Attachment unavailable on this device."));
      req.onerror = () => reject(req.error);
    });
  } finally {
    db.close();
  }
}
export async function saveRecords(rows: Row[], importing: boolean) {
  const db = await database();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(["records", "media"], "readwrite"),
        store = tx.objectStore("records");
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error);
      let index = 0;
      function next() {
        const row = rows[index++];
        if (!row) return;
        if (row.kind === "wellbeing.focusSession" && row.deleted) {
          store.delete([row.kind, row.id]).onsuccess = next;
          return;
        }
        const get = store.get([row.kind, row.id]);
        get.onsuccess = () => {
          const prev = get.result as Row | undefined;
          if (importing && prev && prev.updated >= row.updated) {
            next();
            return;
          }
          const media = separateMedia(row, prev);
          const blobs = tx.objectStore("media");
          for (const id of media.remove) blobs.delete([row.id, id]);
          for (const [id, data] of media.writes) blobs.put(data, [row.id, id]);
          store.put({
            ...media.row,
            updated: importing
              ? row.updated
              : Math.max(Date.now(), (prev?.updated ?? 0) + 1),
          }).onsuccess = next;
        };
      }
      next();
    });
  } finally {
    db.close();
  }
}
