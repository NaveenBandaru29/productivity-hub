import { contrast, mixColor } from "../hub/accent";

/** The accent itself, darkened only as far as its small print needs. */
function card(accent: string, ink: string, dark: boolean) {
  let shade = dark ? 0.45 : 0.2;
  while (contrast(mixColor(accent, "#000000", shade), ink) < 5.5) shade += 0.05;
  return mixColor(accent, "#000000", shade);
}

// Built from the accent, so any custom choice keeps its type legible.
export function reservoirColors(accent: string, dark: boolean) {
  const light = mixColor(accent, "#FFFFFF", 0.83);
  return {
    card: card(accent, light, dark),
    liquid: mixColor(accent, "#FFFFFF", dark ? 0.38 : 0.29),
    light,
    text: "#FFFFFF",
  };
}
