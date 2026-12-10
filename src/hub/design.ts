/**
 * Design tokens — the single source of truth for the product's visual language.
 *
 * Direction: "Stillwater". Calm, premium, made-to-last. Warm porcelain paper,
 * evergreen ink, hairline structure and one soft sunrise of accent behind the
 * day's progress. Depth comes from layered paper tones and a single floating
 * surface, never from heavy effects. Manrope keeps the geometry precise.
 */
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
  rail: 940,
  tablet: 700,
  maxWidth: 1080,
  formWidth: 660,
  gutter: 20,
  wideGutter: 36,
  radius: 26,
  controlRadius: 15,
  cardPadding: 20,
  touchTarget: 44,
} as const;

/** Only floating surfaces and overlays carry a shadow; cards use hairlines. */
export const shadow = {
  none: "none",
  card: "0px 1px 2px rgba(18, 26, 21, 0.04), 0px 10px 30px rgba(18, 26, 21, 0.05)",
  control: "0px 2px 6px rgba(18, 26, 21, 0.10)",
  floating: "0px 2px 8px rgba(18, 26, 21, 0.08), 0px 20px 44px rgba(18, 26, 21, 0.16)",
  sheet: "0px -2px 10px rgba(18, 26, 21, 0.06), 0px 32px 80px rgba(18, 26, 21, 0.28)",
} as const;

/** Shared timing so transitions across the app feel like one hand made them. */
export const motion = {
  fast: 140,
  base: 220,
  slide: 240,
  slow: 340,
  spring: {
    damping: 22,
    stiffness: 300,
    mass: 0.65,
    overshootClamping: true,
  },
} as const;

/**
 * Each weight is its own family. React Native picks weights reliably this way
 * on Android, where a single custom family cannot synthesise new weights.
 */
export const fonts = {
  regular: "Manrope_400Regular",
  medium: "Manrope_500Medium",
  semibold: "Manrope_600SemiBold",
  bold: "Manrope_700Bold",
  extrabold: "Manrope_800ExtraBold",
} as const;

export type Weight = 400 | 500 | 600 | 700 | 800;

const familyFor: Record<Weight, string> = {
  400: fonts.regular,
  500: fonts.medium,
  600: fonts.semibold,
  700: fonts.bold,
  800: fonts.extrabold,
};

/** Use inside a style object: `{ ...weight(600), fontSize: 15 }`. */
export const weight = (value: Weight) => ({ fontFamily: familyFor[value] });

export const typography = {
  display: {
    fontFamily: fonts.extrabold,
    fontSize: 36,
    lineHeight: 42,
    letterSpacing: -1.3,
  },
  displayWide: {
    fontFamily: fonts.extrabold,
    fontSize: 48,
    lineHeight: 54,
    letterSpacing: -2,
  },
  metric: {
    fontFamily: fonts.extrabold,
    fontSize: 32,
    lineHeight: 36,
    letterSpacing: -1.4,
    fontVariant: ["tabular-nums"] as const,
  },
  section: {
    fontFamily: fonts.semibold,
    fontSize: 20,
    lineHeight: 27,
    letterSpacing: -0.45,
  },
  subheading: {
    fontFamily: fonts.semibold,
    fontSize: 16,
    lineHeight: 22,
    letterSpacing: -0.2,
  },
  bodyStrong: {
    fontFamily: fonts.semibold,
    fontSize: 15,
    lineHeight: 23,
  },
  body: {
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 24,
  },
  button: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 20 },
  label: { fontFamily: fonts.semibold, fontSize: 13, lineHeight: 18 },
  eyebrow: {
    fontFamily: fonts.bold,
    fontSize: 11,
    lineHeight: 15,
    letterSpacing: 1.1,
  },
  caption: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 20 },
  numeric: {
    fontFamily: fonts.semibold,
    fontSize: 15,
    lineHeight: 20,
    fontVariant: ["tabular-nums"] as const,
  },
} as const;

export const palette = {
  light: {
    bg: "#F5F4EF",
    surface: "#FFFFFF",
    fg: "#14181A",
    muted: "#5E655F",
    border: "#E3E1D7",
    elevated: "#FFFFFF",
    success: "#2C6A4A",
    warning: "#8A5A12",
    danger: "#A03A32",
  },
  dark: {
    bg: "#0F1311",
    surface: "#171C19",
    fg: "#F2F4EE",
    muted: "#A5ACA2",
    border: "#2B332C",
    elevated: "#20261F",
    success: "#8FD3AA",
    warning: "#E0B877",
    danger: "#FFB4A8",
  },
} as const;
