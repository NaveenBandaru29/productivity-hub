jest.mock("expo-document-picker", () => ({ getDocumentAsync: jest.fn() }));
jest.mock("expo-sharing", () => ({}));
jest.mock("expo-file-system", () => ({
  File: jest.fn((contents: string) => ({ text: async () => contents })),
  Paths: {},
}));
import * as Documents from "expo-document-picker";
import { encodeBackup } from "../src/hub/backup";
import { usePopupStore } from "../src/hub/popup-store";
import { importBackup, isBackup } from "../src/hub/settings-backup";

test("only a backup from this app can be restored", () => {
  expect(isBackup(encodeBackup([]))).toBe(true);
  expect(isBackup("not json")).toBe(false);
  expect(isBackup('{"not":"a backup"}')).toBe(false);
  expect(isBackup(JSON.stringify({ ...JSON.parse(encodeBackup([])), version: 999 }))).toBe(false);
});

test("a wrong file is explained in words instead of asking to restore it", async () => {
  // The mocked file reads back its own address as its contents.
  jest.mocked(Documents.getDocumentAsync).mockResolvedValue({
    canceled: false,
    assets: [{ uri: '{"not":"a backup"}', name: "notes.json", lastModified: 0 }],
  });
  await importBackup();
  expect(usePopupStore.getState().current?.title).toBe("This file can't be restored");
});
