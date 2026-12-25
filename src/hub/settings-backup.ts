import { loadMedia } from "./database";
import { withMedia } from "../notes/media";
import { Platform } from "react-native";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import * as Documents from "expo-document-picker";
import { backupSchema, encodeBackup, type Row } from "./backup";
import { restore } from "./storage";
import { confirmPopup, notifyPopup } from "./popup-store";

const filename = "productivity-hub-backup.json";

export async function exportBackup(rows: Row[]) {
  const contents = encodeBackup(
    await Promise.all(rows.map((row) => withMedia(row, loadMedia))),
  );
  if (Platform.OS === "web") {
    const url = URL.createObjectURL(
      new Blob([contents], { type: "application/json" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    notifyPopup({
      tone: "success",
      title: "Backup exported",
      description: "The backup file is ready. Keep it somewhere safe.",
      confirmLabel: "Done",
      hideCancel: true,
    });
    return;
  }
  if (!(await Sharing.isAvailableAsync()))
    throw new Error("File sharing is unavailable on this device.");
  const file = new File(Paths.cache, filename);
  await file.write(contents);
  await Sharing.shareAsync(file.uri, {
    mimeType: "application/json",
    UTI: "public.json",
  });
  notifyPopup({
    tone: "success",
    title: "Backup exported",
    description: "The backup file is ready. Keep it somewhere safe.",
    confirmLabel: "Done",
    hideCancel: true,
  });
}

/** Whether the text can be restored, before anyone is asked to confirm it. */
export function isBackup(text: string) {
  try {
    return backupSchema.safeParse(JSON.parse(text)).success;
  } catch {
    return false;
  }
}

export async function importBackup() {
  const doc = await Documents.getDocumentAsync({
    type: ["application/json", "text/plain", "application/octet-stream"],
    copyToCacheDirectory: true,
  });
  if (doc.canceled) return;
  const text =
    Platform.OS === "web"
      ? await (await fetch(doc.assets[0].uri)).text()
      : await new File(doc.assets[0].uri).text();
  if (!isBackup(text)) {
    notifyPopup({
      tone: "danger",
      icon: "warning",
      title: "This file can't be restored",
      description:
        "It isn't a backup from this app, it is damaged, or a newer version of the app made it. Nothing on this device was changed.",
      details: [{ label: "File", value: doc.assets[0].name ?? "Unnamed file" }],
      confirmLabel: "Close",
      hideCancel: true,
    });
    return;
  }
  const restored = await confirmPopup({
    tone: "warning",
    icon: "warning",
    title: "Restore this backup?",
    description:
      "New records are added. For matching records, the latest edit wins. This device keeps its copy if the timestamps match.",
    details: [
      { label: "File", value: doc.assets[0].name ?? filename },
      {
        label: "Effect",
        value: "Includes notes, media, reminders, settings and portable rules",
      },
    ],
    confirmLabel: "Restore backup",
    cancelLabel: "Cancel",
    onConfirm: async () => {
      await restore(text);
    },
  });
  if (!restored) return;
  notifyPopup({
    tone: "success",
    title: "Backup restored",
    description:
      "Your notes, attachments, reminders, settings and portable wellbeing rules were combined with this device.",
    confirmLabel: "Done",
    hideCancel: true,
  });
}
