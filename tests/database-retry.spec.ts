import { loadRecords } from "../src/hub/database";
import { openDatabaseAsync } from "expo-sqlite";

jest.mock("expo-sqlite", () => ({ openDatabaseAsync: jest.fn() }));

test("a transient open or migration failure can be retried without losing a saved record", async () => {
  const saved = { kind: "reminders.list", id: "one", updated: 1, deleted: false, value: {name: "Work"} };
  const db = {
    execAsync: jest.fn().mockRejectedValueOnce(new Error("busy")).mockResolvedValue(undefined),
    closeAsync: jest.fn().mockResolvedValue(undefined),
    getAllAsync: jest.fn().mockResolvedValue([{body: JSON.stringify(saved)}]),
  };
  const open = openDatabaseAsync as jest.Mock;
  open.mockRejectedValueOnce(new Error("locked")).mockResolvedValue(db);
  await expect(loadRecords()).rejects.toThrow("locked");
  await expect(loadRecords()).rejects.toThrow("busy");
  expect(db.closeAsync).toHaveBeenCalledTimes(1);
  await expect(Promise.all([loadRecords(), loadRecords()])).resolves.toEqual([[saved], [saved]]);
  expect(open).toHaveBeenCalledTimes(3);
});
