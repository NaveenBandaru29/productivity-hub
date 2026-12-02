import { Keyboard } from "react-native";
import type { VisibleArea } from "./keyboard-geometry";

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
