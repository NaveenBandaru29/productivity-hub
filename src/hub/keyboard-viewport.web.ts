import type { VisibleArea } from "./keyboard-geometry";

export function areaInWindow(area: VisibleArea | null) {
  return area;
}

// Some browsers resize the layout viewport, others only the visual viewport.
export function observeKeyboard(change: (area: VisibleArea | null) => void) {
  const viewport = window.visualViewport;
  let width = window.innerWidth;
  let restingHeight = window.innerHeight;
  let open = false;

  function update() {
    const height = viewport?.height ?? window.innerHeight;
    const editing = document.activeElement?.matches("input, textarea, [contenteditable=true]");
    if (width !== window.innerWidth || (!editing && !open)) {
      width = window.innerWidth;
      restingHeight = window.innerHeight;
    }
    // Ignore browser toolbars and pinch zoom.
    const covered = (viewport?.scale ?? 1) === 1 &&
      Math.max(restingHeight, window.innerHeight) - height > 80;
    if (covered && (editing || open)) {
      const top = viewport?.offsetTop ?? 0;
      open = true;
      change({ top, bottom: top + height });
    } else if (open) {
      open = false;
      restingHeight = window.innerHeight;
      change(null);
    }
  }
  viewport?.addEventListener("resize", update);
  viewport?.addEventListener("scroll", update);
  window.addEventListener("resize", update);
  document.addEventListener("focusin", update);
  update();
  return () => {
    viewport?.removeEventListener("resize", update);
    viewport?.removeEventListener("scroll", update);
    window.removeEventListener("resize", update);
    document.removeEventListener("focusin", update);
  };
}
