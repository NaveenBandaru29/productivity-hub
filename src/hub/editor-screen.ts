import { Platform } from "react-native";

/**
 * How an editor opens. Android's sheet can be swiped away without asking, which
 * would drop a half-written form, so there an editor is a full page that rises
 * from the bottom and Back can ask first.
 */
export function editorScreen(quiet: boolean) {
  if (Platform.OS === "android")
    return {
      headerShown: false,
      presentation: "modal" as const,
      animation: quiet ? ("none" as const) : ("slide_from_bottom" as const),
    };
  return {
    headerShown: false,
    presentation: "formSheet" as const,
    sheetGrabberVisible: true,
    sheetAllowedDetents: [1],
    gestureEnabled: true,
  };
}
