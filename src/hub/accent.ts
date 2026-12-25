import { defaultAccent, palette } from "./design";

function channels(hex: string) {
  return [1, 3, 5].map((offset) => parseInt(hex.slice(offset, offset + 2), 16));
}

export function mixColor(from: string, to: string, amount: number) {
  const destination = channels(to);
  return (
    "#" +
    channels(from)
      .map((value, index) =>
        Math.round(value + (destination[index] - value) * amount)
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
      .toUpperCase()
  );
}

function luminance(color: string) {
  const [r, g, b] = channels(color).map((value) => {
    const v = value / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(first: string, second: string) {
  const a = luminance(first),
    b = luminance(second);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

const linear = (v: number) =>
  v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
const encoded = (v: number) =>
  v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055;

// OKLab, where a hue can turn without the colour looking lighter or darker.
function toLab(hex: string) {
  const [r, g, b] = channels(hex).map((value) => linear(value / 255));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function fromLab(L: number, a: number, b: number) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return (
    "#" +
    [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
    ]
      .map((value) =>
        Math.round(255 * Math.min(1, Math.max(0, encoded(value))))
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
      .toUpperCase()
  );
}

/** The hue in degrees, or null for a grey. */
export function hueOf(hex: string) {
  const [, a, b] = toLab(hex);
  if (Math.hypot(a, b) < 0.002) return null;
  return ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360;
}

/** The colour's own hue at a chosen lightness, with at most that much chroma. */
export function tone(hex: string, lightness: number, chroma: number) {
  const [, a, b] = toLab(hex);
  const own = Math.hypot(a, b);
  const keep = own < 0.002 ? 0 : Math.min(1, chroma / own);
  return fromLab(lightness, a * keep, b * keep);
}

const neutralKeys = [
  "bg",
  "surface",
  "fg",
  "muted",
  "border",
  "outline",
  "elevated",
  "track",
] as const;

/**
 * The base greys are drawn for the default evergreen. Any other accent turns
 * them to its own hue at the same lightness, so contrast holds and no green is
 * left behind. A muted accent tints less, and a grey one not at all.
 */
export function surfaceColors(accent: string, dark: boolean) {
  const base = dark ? palette.dark : palette.light;
  if (accent === defaultAccent) return base;
  const [, a, b] = toLab(accent);
  const chroma = Math.hypot(a, b);
  const strength = chroma < 0.002 ? 0 : Math.min(1, chroma / 0.06) * 1.25;
  const turned = Object.fromEntries(
    neutralKeys.map((key) => {
      const [L, x, y] = toLab(base[key]);
      const tint = chroma ? (Math.hypot(x, y) * strength) / chroma : 0;
      return [key, fromLab(L, a * tint, b * tint)];
    }),
  ) as Record<(typeof neutralKeys)[number], string>;
  return { ...base, ...turned };
}

// Keep one portable hex value per preset. Only its display tone changes with the surface.
const darkTones: Record<string, string> = {
  [palette.light.success]: palette.dark.success,
  [palette.light.tertiary]: palette.dark.tertiary,
  [palette.light.danger]: palette.dark.danger,
  "#2B313A": palette.dark.fg,
  "#1D4E89": "#A7C8FF",
};

export function accentTone(hex: string, dark: boolean) {
  if (hex === defaultAccent)
    return dark ? palette.dark.primary : palette.light.primary;
  return dark ? (darkTones[hex] ?? hex) : hex;
}

export function accentColors(accentFill: string, dark: boolean) {
  const surfaces = surfaceColors(accentFill, dark);
  const { bg, surface } = surfaces;
  const wash =
    accentFill === defaultAccent
      ? surfaces.elevated
      : mixColor(surface, accentFill, dark ? 0.14 : 0.075);
  const onAccent =
    contrast(accentFill, "#FFFFFF") >= 4.5 ? "#FFFFFF" : "#000000";
  const ink = dark ? "#FFFFFF" : "#000000";
  let accent = accentTone(accentFill, dark);
  for (
    let step = 1;
    step <= 20 &&
    [bg, surface, wash].some(
      (background) => contrast(accent, background) < 4.5,
    );
    step++
  ) {
    accent = mixColor(accentFill, ink, step / 20);
  }
  return {
    ...surfaces,
    divider: mixColor(surface, surfaces.border, 0.6),
    selected: accentFill === defaultAccent ? surfaces.primary : accentFill,
    onSelected: accentFill === defaultAccent ? surfaces.onPrimary : onAccent,
    accentFill,
    onAccent,
    accent,
    primary: accent,
    // Ink on the accent, such as a switch's thumb: the accent's own deep shade.
    onPrimary:
      accentFill === defaultAccent || !dark
        ? surfaces.onPrimary
        : mixColor(accent, "#000000", 0.8),
    wash,
    // A second, stronger paper tint for selected rows and feature chrome.
    tint: mixColor(surface, accentFill, dark ? 0.22 : 0.13),
  };
}
