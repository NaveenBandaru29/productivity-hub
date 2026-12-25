import { contrast, tone } from "./accent";
import { glow } from "./design";

export type DayPhase = "dawn" | "day" | "dusk" | "night";

export function dayPhase(hour: number): DayPhase {
  if (hour >= 5 && hour < 8) return "dawn";
  if (hour >= 8 && hour < 17) return "day";
  if (hour >= 17 && hour < 20) return "dusk";
  return "night";
}

type Tone = readonly [lightness: number, chroma: number];
type Tones = Record<"sky" | "horizon" | "far" | "mid" | "near" | "ink" | "soft", Tone>;

// Lightness and strength only. The hue is always the chosen accent's own, so
// one set of drawings belongs to every theme at every hour.
const tones: Record<"light" | "dusk" | "deep" | "night", Tones> = {
  light: {
    sky: [0.875, 0.045],
    horizon: [0.95, 0.022],
    far: [0.79, 0.058],
    mid: [0.6, 0.078],
    near: [0.4, 0.074],
    ink: [0.25, 0.05],
    soft: [0.36, 0.05],
  },
  dusk: {
    sky: [0.36, 0.068],
    horizon: [0.52, 0.075],
    far: [0.44, 0.072],
    mid: [0.33, 0.062],
    near: [0.23, 0.045],
    ink: [0.98, 0.012],
    soft: [0.9, 0.03],
  },
  night: {
    sky: [0.27, 0.052],
    horizon: [0.4, 0.066],
    far: [0.355, 0.06],
    mid: [0.285, 0.05],
    near: [0.205, 0.038],
    ink: [0.97, 0.012],
    soft: [0.85, 0.032],
  },
  // The dark theme by day: its page is near black, so the nearest ridge is too.
  deep: {
    sky: [0.31, 0.058],
    horizon: [0.45, 0.07],
    far: [0.385, 0.062],
    mid: [0.3, 0.05],
    near: [0.225, 0.036],
    ink: [0.97, 0.012],
    soft: [0.86, 0.032],
  },
};

/** The colours of a landscape, from the accent, the theme and the hour. */
export function scenePaint(accent: string, dark: boolean, hour: number) {
  const phase = dayPhase(hour);
  const night = phase === "night";
  const set = night
    ? tones.night
    : dark
      ? tones.deep
      : phase === "dusk"
        ? tones.dusk
        : tones.light;
  const at = (name: keyof Tones) => tone(accent, set[name][0], set[name][1]);
  const sky = at("sky");
  const ink = at("ink");
  return {
    phase,
    /** Whether text and system icons on the sky are light. */
    deep: contrast(sky, "#FFFFFF") > 4.5,
    sky,
    horizon: at("horizon"),
    far: at("far"),
    mid: at("mid"),
    near: at("near"),
    ink,
    soft: at("soft"),
    /** Pale marks on the nearest ridge: petals, sails, a trail. */
    pale: tone(accent, 0.93, 0.03),
    light: night ? glow.moon : glow.sun,
    halo: night ? glow.moon : glow.halo,
  };
}
export type ScenePaint = ReturnType<typeof scenePaint>;

/** Where the sun or moon stands: across the sky from 0 to 1, and how high. */
export function skyPosition(hour: number) {
  const night = hour < 5 || hour >= 20;
  const along = night ? ((hour + 4) % 24) / 9 : (hour - 5) / 15;
  const x = Math.min(1, Math.max(0, along));
  return { x, rise: Math.sin(Math.PI * x) };
}
