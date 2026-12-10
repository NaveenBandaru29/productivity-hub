import { mixColor } from "../hub/accent";

// Darken both ends enough to keep the light type legible for any custom accent.
export function reservoirColors(accent: string, dark: boolean) {
  return {
    // In dark mode the card sits just above the page, while staying dark
    // enough for white text on every accent, including white itself.
    deep: mixColor(accent, "#000000", dark ? 0.58 : 0.66),
    shallow: mixColor(accent, "#000000", dark ? 0.66 : 0.56),
    liquid: mixColor(accent, "#FFFFFF", dark ? 0.38 : 0.29),
    light: mixColor(accent, "#FFFFFF", 0.83),
    text: "#FFFFFF",
  };
}
