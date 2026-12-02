export type VisibleArea = { top: number; bottom: number };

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
