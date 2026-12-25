import { Keyboard, Platform, StatusBar, TurboModuleRegistry, type TurboModule } from "react-native";
import { keyboardInWindow, type VisibleArea } from "./keyboard-geometry";

interface DeviceInfo extends TurboModule {
  getConstants(): { isEdgeToEdge?: boolean };
}

/** The keyboard's area in the coordinates `measureInWindow` uses on a screen. */
export function areaInWindow(area: VisibleArea | null) {
  if (!area || Platform.OS !== "android") return area;
  const edgeToEdge = !!TurboModuleRegistry.get<DeviceInfo>("DeviceInfo")?.getConstants().isEdgeToEdge;
  return keyboardInWindow(area, StatusBar.currentHeight ?? 0, edgeToEdge);
}

export function observeKeyboard(change: (area: VisibleArea | null) => void) {
  function show({ screenY }: { screenY: number }) {
    change({ top: 0, bottom: screenY });
  }
  const shown = Keyboard.addListener("keyboardDidShow", e => show(e.endCoordinates));
  const hidden = Keyboard.addListener("keyboardDidHide", () => change(null));
  const current = Keyboard.metrics();
  if (current) show(current);
  return () => { shown.remove(); hidden.remove(); };
}
