// Daybreak. One landscape seen at the real hour, a sheet of paper sliding over
// it, and one evergreen for actions. Gold belongs to the sun and to "now".
// Dimensions use logical pixels on a four-point spacing scale.
export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export const layout = {
  rail: 1024,
  tablet: 768,
  maxWidth: 960,
  formWidth: 660,
  gutter: 16,
  wideGutter: 24,
  /** The page's paper, where it rises over the landscape. */
  sheetRadius: 28,
  radius: 22,
  controlRadius: 14,
  cardPadding: 16,
  touchTarget: 44,
  /** Android's smallest comfortable target. `Touch` reaches it past its edges. */
  reach: 48,
  /** The row that holds Back and a page's one action. */
  bar: 56,
  dock: 64,
} as const;

/** Only floating surfaces and overlays carry a shadow; cards sit flat on the page. */
export const shadow = {
  none: "none",
  control: "0px 2px 6px rgba(20, 26, 35, 0.12)",
  floating: "0px 8px 24px rgba(0,0,0,0.12)",
  floatingDark: "0px 8px 28px rgba(0,0,0,0.45)",
  sheet:
    "0px -2px 10px rgba(18, 26, 21, 0.06), 0px 32px 80px rgba(18, 26, 21, 0.28)",
} as const;

/** Shared timing so transitions across the app feel like one hand made them. */
export const motion = {
  fast: 120,
  exit: 160,
  base: 220,
  slide: 220,
  slow: 340,
  /** A tile growing into the screen it opens. */
  travel: 420,
  /** A main figure counting to its value. */
  count: 800,
} as const;

/** Bezier control points, shared by Reanimated, CSS and navigation easing. */
export const curves = {
  /** Arrivals and answers to a tap: quick off the mark, then settling. */
  out: [0.23, 1, 0.32, 1],
  /** Something already on screen travelling to a new place. */
  inOut: [0.77, 0, 0.175, 1],
  /** Sheets and full-screen surfaces. */
  sheet: [0.32, 0.72, 0, 1],
} as const;

/** Stacking order for layers that share a parent. */
export const layers = { scene: 0, sheet: 1, bar: 2, float: 3, overlay: 1000 } as const;

/**
 * How fast each plane of a landscape follows the finger. The page itself moves
 * at 1, so anything lower reads as further away.
 */
export const parallax = { sun: 0.1, far: 0.5, mid: 0.7, object: 0.8, near: 0.88, hero: 0.72 } as const;

/**
 * Springs for anything that moves. They keep their speed when a tap interrupts
 * them, so a reversed switch or tab turns around instead of restarting.
 * Durations are perceptual: the eye reads the move as finished by then.
 */
export const springs = {
  /** Controls answering a finger: a press letting go, a switch, a tab. */
  snappy: { duration: 260, dampingRatio: 0.78 },
  /** Content arriving or making room. No bounce, so text never wobbles. */
  smooth: { duration: 340, dampingRatio: 1 },
  /** Rings, bars and levels filling up. */
  fill: { duration: 620, dampingRatio: 1 },
  /** A small reward: a tick landing, a flower opening. */
  bouncy: { duration: 480, dampingRatio: 0.55 },
  /** The landscape rising into place when a page opens. */
  arrive: { duration: 760, dampingRatio: 1 },
} as const;

/**
 * Each weight is its own family. React Native picks weights reliably this way
 * on Android, where a single custom family cannot synthesise new weights.
 */
export const fonts = {
  regular: "InstrumentSans_400Regular",
  medium: "InstrumentSans_500Medium",
  semibold: "InstrumentSans_600SemiBold",
  bold: "InstrumentSans_700Bold",
  display: "BricolageGrotesque_700Bold",
  headline: "BricolageGrotesque_600SemiBold",
} as const;

export type Weight = 400 | 500 | 600 | 700 | 800;

const familyFor: Record<Weight, string> = {
  400: fonts.regular,
  500: fonts.medium,
  600: fonts.semibold,
  700: fonts.bold,
  800: fonts.display,
};

/** Use inside a style object: `{ ...weight(600), fontSize: 15 }`. */
export const weight = (value: Weight) => ({ fontFamily: familyFor[value] });

export const typography = {
  display: {
    fontFamily: fonts.display,
    fontSize: 36,
    lineHeight: 40,
    letterSpacing: -1,
  },
  displayWide: {
    fontFamily: fonts.display,
    fontSize: 48,
    lineHeight: 52,
    letterSpacing: -1.5,
  },
  /** The one number a screen is about. */
  figure: {
    fontFamily: fonts.display,
    fontSize: 56,
    lineHeight: 60,
    letterSpacing: -2,
    fontVariant: ["tabular-nums"] as const,
  },
  metric: {
    fontFamily: fonts.headline,
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.7,
    fontVariant: ["tabular-nums"] as const,
  },
  section: {
    fontFamily: fonts.headline,
    fontSize: 20,
    lineHeight: 26,
    letterSpacing: -0.4,
  },
  /** The title beside a back or close control. */
  bar: {
    fontFamily: fonts.headline,
    fontSize: 20,
    lineHeight: 26,
    letterSpacing: -0.4,
  },
  subheading: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 22 },
  bodyStrong: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 22 },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22 },
  button: {
    fontFamily: fonts.semibold,
    fontSize: 15,
    lineHeight: 20,
  },
  label: {
    fontFamily: fonts.medium,
    fontSize: 13,
    lineHeight: 18,
  },
  eyebrow: {
    fontFamily: fonts.semibold,
    fontSize: 12,
    lineHeight: 16,
  },
  caption: {
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 18,
  },
  numeric: {
    fontFamily: fonts.medium,
    fontSize: 13,
    lineHeight: 18,
    fontVariant: ["tabular-nums"] as const,
  },
} as const;

export const defaultAccent = "#1C5A45";

/** The sun, the moon, and whatever is happening right now. Never decoration. */
export const glow = { sun: "#F5BC68", halo: "#F9D9A4", moon: "#F4EBD2" } as const;

export const palette = {
  light: {
    bg: "#EEF3EF",
    surface: "#FFFFFF",
    fg: "#10211B",
    muted: "#4B5B54",
    // Hairlines between groups; never the only edge of a control.
    border: "#DAE3DD",
    // Edges of inputs, checkboxes and switches: at least 3:1 on a surface.
    outline: "#718179",
    elevated: "#E3EFE8",
    track: "#DEE8E2",
    primary: "#1C5A45",
    onPrimary: "#FFFFFF",
    success: "#2C6B47",
    tertiary: "#7A4B1E",
    warning: "#8A5A12",
    danger: "#B3261E",
  },
  dark: {
    bg: "#0B1411",
    surface: "#15211D",
    fg: "#E6F0EB",
    muted: "#A5B6AE",
    border: "#24332D",
    outline: "#768A81",
    elevated: "#1C2D27",
    track: "#273831",
    primary: "#8FD3B4",
    onPrimary: "#06291D",
    success: "#9BD7AE",
    tertiary: "#E5BFA1",
    warning: "#E0B877",
    danger: "#FFB3AF",
  },
} as const;

/** One hue per tool, as [light, dark], so a tool is recognisable everywhere. */
export const hues = {
  blue: ["#1B57B0", "#A7C8FF"],
  violet: ["#6B45C6", "#C9B5FF"],
  green: ["#2C7A4B", "#9BD7AE"],
  coral: ["#BF432B", "#FFB4A1"],
  teal: ["#0F766E", "#8ADBD0"],
  sky: ["#0B6FAE", "#9AD3FF"],
  amber: ["#8F5600", "#F0C078"],
  rose: ["#B4336C", "#FFB1CC"],
  olive: ["#5E6B12", "#C8D67A"],
} as const;
export type Hue = keyof typeof hues;
export const hueColor = (hue: Hue, dark: boolean) => hues[hue][dark ? 1 : 0];
