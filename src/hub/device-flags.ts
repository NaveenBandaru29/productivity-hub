import deviceStorage from "expo-sqlite/kv-store";

/** Small choices that belong to this device, so they stay out of backups. */
export const readFlag = (key: string) => deviceStorage.getItemAsync(key);
export const writeFlag = (key: string, value: string) =>
  deviceStorage.setItemAsync(key, value);
