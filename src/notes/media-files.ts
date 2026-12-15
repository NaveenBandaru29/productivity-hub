import { Platform } from "react-native";
import { File, Paths } from "expo-file-system";
import { getDocumentAsync } from "expo-document-picker";
import { randomUUID } from "expo-crypto";
import { attachment, maxBytes, type Voice } from "./media";

export function duration(ms: number) {
  const seconds = Math.ceil(ms / 1000);
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
}

async function read(uri: string) {
  const large = Error("This file is too large. Choose a file up to 12 MB.");
  if (Platform.OS === "web") {
    const blob = await (await fetch(uri)).blob();
    if (blob.size > maxBytes) throw large;
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(",")[1]);
      reader.onerror = () => reject(Error("Unable to read this file."));
      reader.readAsDataURL(blob);
    });
  }
  const file = new File(uri);
  if (file.size > maxBytes) throw large;
  return file.base64();
}

export function removeTemp(uri: string) {
  if (Platform.OS === "web") {
    if (uri.startsWith("blob:")) URL.revokeObjectURL(uri);
    return;
  }
  if (
    uri.startsWith(Paths.cache.uri + "/") ||
    (Paths.cache.uri.endsWith("/") && uri.startsWith(Paths.cache.uri))
  ) {
    const file = new File(uri);
    if (file.exists) file.delete();
  }
}

export async function pickImage() {
  const picked = await getDocumentAsync({
    type: ["image/jpeg", "image/png", "image/webp"],
    copyToCacheDirectory: true,
    base64: false,
  });
  if (picked.canceled) return;
  const { uri } = picked.assets[0];
  try {
    const data = await read(uri);
    const mime = data.startsWith("/9j/")
      ? "image/jpeg"
      : data.startsWith("iVBOR")
        ? "image/png"
        : "image/webp";
    const result = attachment.safeParse({
      kind: "image",
      id: randomUUID(),
      data,
      mime,
    });
    if (!result.success) throw Error("Choose a JPEG, PNG or WebP image.");
    return result.data;
  } finally {
    removeTemp(uri);
  }
}

export async function voiceClip(uri: string, ms: number): Promise<Voice> {
  try {
    const data = await read(uri);
    const mime = data.startsWith("GkXf") ? "audio/webm" : "audio/mp4";
    const result = attachment.safeParse({
      kind: "voice",
      id: randomUUID(),
      mime,
      ms,
      data,
    });
    if (!result.success || result.data.kind !== "voice")
      throw Error("Could not read the recording. Please try again.");
    return result.data;
  } finally {
    removeTemp(uri);
  }
}

export async function playbackUri(clip: Voice, data: string) {
  if (Platform.OS === "web") return "data:" + clip.mime + ";base64," + data;
  const file = new File(
    Paths.cache,
    randomUUID() + (clip.mime === "audio/mp4" ? ".m4a" : ".webm"),
  );
  try {
    await file.write(data, { encoding: "base64" });
    return file.uri;
  } catch (error) {
    removeTemp(file.uri);
    throw error;
  }
}
