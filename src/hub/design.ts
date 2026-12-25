// Calm Hub. White cards on a cool canvas, one blue for actions, and a hue per
// tool. Dimensions use logical pixels on a four-point spacing scale.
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
  radius: 20,
  controlRadius: 12,
  cardPadding: 16,
  touchTarget: 44,
} as const;

/** Only floating surfaces and overlays carry a shadow; cards use hairlines. */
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
  display: "RedHatDisplay_700Bold",
  headline: "RedHatDisplay_600SemiBold",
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
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: -0.4,
  },
  displayWide: {
    fontFamily: fonts.display,
    fontSize: 36,
    lineHeight: 42,
    letterSpacing: -0.5,
  },
  metric: {
    fontFamily: fonts.headline,
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.3,
    fontVariant: ["tabular-nums"] as const,
  },
  section: {
    fontFamily: fonts.headline,
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: -0.2,
  },
  /** The title beside a back or close control. */
  bar: {
    fontFamily: fonts.display,
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.3,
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

export const defaultAccent = "#1D4E89";

export const palette = {
  light: {
    bg: "#F4F6FA",
    surface: "#FFFFFF",
    fg: "#141A23",
    muted: "#515966",
    // Hairlines around cards and between rows; never the only edge of a control.
    border: "#E1E5ED",
    // Edges of inputs, checkboxes and switches: at least 3:1 on a surface.
    outline: "#7A8291",
    elevated: "#ECF2FD",
    track: "#E6EAF2",
    primary: "#1B57B0",
    onPrimary: "#FFFFFF",
    success: "#2C6B47",
    tertiary: "#7A4B1E",
    warning: "#8A5A12",
    danger: "#B3261E",
  },
  dark: {
    bg: "#0D1117",
    surface: "#171C24",
    fg: "#E6EAF2",
    muted: "#A9B1BF",
    border: "#272E39",
    outline: "#7C8595",
    elevated: "#202937",
    track: "#2B323D",
    primary: "#A7C8FF",
    onPrimary: "#003060",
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
