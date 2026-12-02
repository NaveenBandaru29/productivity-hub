import { mixColor } from "../hub/accent";

// Darken both ends enough to keep the light type legible for any custom accent.
export function reservoirColors(accent: string, dark: boolean) {
  return {
    deep: mixColor(accent, "#000000", dark ? 0.82 : 0.66),
    shallow: mixColor(accent, "#000000", dark ? 0.68 : 0.56),
    liquid: mixColor(accent, "#FFFFFF", dark ? 0.38 : 0.29),
    light: mixColor(accent, "#FFFFFF", 0.83),
    text: "#FFFFFF",
  };
}
