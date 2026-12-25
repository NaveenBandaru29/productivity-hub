export type Rect = { x: number; y: number; width: number; height: number };

type Measurable = {
  measureInWindow?: (
    cb: (x: number, y: number, w: number, h: number) => void,
  ) => void;
  getBoundingClientRect?: () => {
    left: number;
    top: number;
    width: number;
    height: number;
  };
};

/**
 * Where something sits in its window. Resolves `null` when the platform cannot
 * say, such as in tests, so the popup still opens, with a plain fade.
 */
export function measureTarget(target: unknown): Promise<Rect | null> {
  const node = target as Measurable | null;
  return new Promise((resolve) => {
    if (!node) return resolve(null);
    if (typeof node.getBoundingClientRect === "function") {
      const r = node.getBoundingClientRect();
      return resolve(
        r.width > 0 && r.height > 0
          ? { x: r.left, y: r.top, width: r.width, height: r.height }
          : null,
      );
    }
    if (typeof node.measureInWindow !== "function") return resolve(null);
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) resolve(null);
      settled = true;
    }, 120);
    node.measureInWindow((x, y, width, height) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(width > 0 && height > 0 ? { x, y, width, height } : null);
    });
  });
}

/**
 * A rectangle measured on the page, moved into the popup layer's own frame.
 *
 * Android reports window positions relative to the area below the status bar
 * unless the app draws edge to edge, while a popup that covers the status bar
 * starts at the very top. Measuring the layer the same way and taking its
 * position away cancels that difference on every platform.
 */
export function placeInLayer(at: Rect, layer: Rect | null): Rect {
  return layer ? { ...at, x: at.x - layer.x, y: at.y - layer.y } : at;
}

export function sameRect(a: Rect, b: Rect) {
  return (
    Math.abs(a.x - b.x) < 0.5 &&
    Math.abs(a.y - b.y) < 0.5 &&
    Math.abs(a.width - b.width) < 0.5 &&
    Math.abs(a.height - b.height) < 0.5
  );
}
