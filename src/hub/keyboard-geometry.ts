export type VisibleArea = { top: number; bottom: number };

// Android reports the keyboard from the top of the screen. Unless the app
// was built edge to edge, as Expo Go is not, views are measured from under
// the status bar, so the same line reads that much lower.
export function keyboardInWindow(area: VisibleArea, statusBar: number, edgeToEdge: boolean): VisibleArea {
  const shift = edgeToEdge ? 0 : statusBar;
  return { top: Math.max(0, area.top - shift), bottom: area.bottom - shift };
}

// Prefer the whole labelled field and any nearby action. On a short screen,
// keep the field itself visible and leave the action reachable by scrolling.
export function fieldScrollDelta(area: VisibleArea, top: number, height: number, actionSpace: number) {
  const gap = 12;
  const available = Math.max(0, area.bottom - area.top - gap * 2);
  if (height > available) return top - area.top - gap;
  const bottom = top + height + Math.min(actionSpace, Math.max(0, available - height));
  if (bottom > area.bottom - gap) {
    return Math.min(bottom - area.bottom + gap, Math.max(0, top - area.top - gap));
  }
  return Math.min(0, top - area.top - gap);
}

// An editor toolbar sits outside the scroller. Only cover the remaining
// overlap after Android/browser resizing or the iOS KeyboardAvoidingView.
export function editorViewport(y: number, height: number, area: VisibleArea | null, keyboardAvoiding: boolean, safeTop = 0) {
  // Android reports the keyboard in screen coordinates. Depending on the
  // host, measureInWindow may start below the status bar or include it.
  const screenTop = Math.max(y, safeTop);
  const overlap = area ? Math.max(0, screenTop + height - area.bottom) : 0;
  const visible = height - overlap;
  return {
    bottom: keyboardAvoiding ? 0 : overlap,
    compact: !!area || visible < 540,
    short: visible < 340,
  };
}
