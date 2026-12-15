import { isRunningInExpoGo } from "expo";
import { Platform } from "react-native";

// Expo Go 58 on Android throws when reading or creating scoped channels
// (expo/expo#53907). Let the host own its default channel in Expo Go.
function usesHostChannel() {
  return Platform.OS === "android" && isRunningInExpoGo();
}

export function supportsCustomChannels() {
  return Platform.OS === "android" && !usesHostChannel();
}

export function notificationChannel(channelId: string) {
  return usesHostChannel() ? {} : { channelId };
}
