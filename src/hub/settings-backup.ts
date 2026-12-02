import { Alert, Platform } from "react-native";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import * as Documents from "expo-document-picker";
import { encodeBackup, type Row } from "./backup";
import { restore } from "./storage";

const filename = "productivity-hub-backup.json";

export async function exportBackup(rows: Row[]) {
  if (Platform.OS === "web") {
    const url = URL.createObjectURL(
      new Blob([encodeBackup(rows)], { type: "application/json" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    return;
  }
  if (!(await Sharing.isAvailableAsync()))
    throw new Error("File sharing is unavailable on this device.");
  const file = new File(Paths.cache, filename);
  await file.write(encodeBackup(rows));
  await Sharing.shareAsync(file.uri, {
    mimeType: "application/json",
    UTI: "public.json",
  });
}

export async function importBackup() {
  const doc = await Documents.getDocumentAsync({
    type: ["application/json", "text/plain", "application/octet-stream"],
    copyToCacheDirectory: true,
  });
  if (doc.canceled) return;
  await restore(
    Platform.OS === "web"
      ? await (await fetch(doc.assets[0].uri)).text()
      : await new File(doc.assets[0].uri).text(),
  );
  if (Platform.OS === "web") {
    window.alert("Backup restored");
    return;
  }
  Alert.alert(
    "Backup restored",
    "Your reminders, settings, and portable wellbeing rules have been combined.",
  );
}
