// Calm Hub. Dimensions use logical pixels on a four-point spacing scale.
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
  radius: 16,
  controlRadius: 12,
  cardPadding: 16,
  touchTarget: 44,
} as const;

/** Only floating surfaces and overlays carry a shadow; cards use hairlines. */
export const shadow = {
  none: "none",
  card: "0px 1px 2px rgba(18, 26, 21, 0.04), 0px 10px 30px rgba(18, 26, 21, 0.05)",
  control: "0px 2px 6px rgba(18, 26, 21, 0.10)",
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
  mono: "SourceCodePro_500Medium",
  monoStrong: "SourceCodePro_600SemiBold",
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
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.2,
  },
  subheading: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 22 },
  bodyStrong: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 22 },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22 },
  button: {
    fontFamily: fonts.semibold,
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.1,
  },
  label: {
    fontFamily: fonts.medium,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.2,
  },
  eyebrow: {
    fontFamily: fonts.semibold,
    fontSize: 10,
    lineHeight: 14,
    letterSpacing: 0.8,
  },
  caption: {
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 17,
    letterSpacing: 0.1,
  },
  numeric: { fontFamily: fonts.mono, fontSize: 12, lineHeight: 16 },
  counter: {
    fontFamily: fonts.monoStrong,
    fontSize: 20,
    lineHeight: 26,
    letterSpacing: -0.2,
  },
} as const;

export const defaultAccent = "#1D4E89";

export const palette = {
  light: {
    bg: "#F8F9FF",
    surface: "#FFFFFF",
    fg: "#161C24",
    muted: "#424750",
    border: "#C3C6D1",
    outline: "#737781",
    elevated: "#EFF4FF",
    track: "#E9EEFA",
    primary: "#00376C",
    onPrimary: "#FFFFFF",
    success: "#456554",
    tertiary: "#4A321C",
    warning: "#8A5A12",
    danger: "#AA3436",
  },
  dark: {
    bg: "#0E141C",
    surface: "#1A2028",
    fg: "#DDE3EE",
    muted: "#C3C6D1",
    border: "#424750",
    outline: "#8D919B",
    elevated: "#242A33",
    track: "#2F353E",
    primary: "#A7C8FF",
    onPrimary: "#003060",
    success: "#ACCFBA",
    tertiary: "#E5BFA1",
    warning: "#E0B877",
    danger: "#FFB3AF",
  },
} as const;
