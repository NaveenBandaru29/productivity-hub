export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const layout = {
  rail: 1000,
  tablet: 700,
  maxWidth: 1120,
  formWidth: 680,
  gutter: 16,
  wideGutter: 36,
  radius: 20,
  controlRadius: 12,
  touchTarget: 44,
} as const;

export const typography = {
  display: { fontSize: 34, lineHeight: 40, fontWeight: "700", letterSpacing: -1.2 },
  displayWide: { fontSize: 44, lineHeight: 52, fontWeight: "700", letterSpacing: -1.8 },
  section: { fontSize: 19, lineHeight: 25, fontWeight: "700", letterSpacing: -0.35 },
  body: { fontSize: 15, lineHeight: 22 },
  caption: { fontSize: 13, lineHeight: 19 },
} as const;

export const palette = {
  light: {
    bg: "#F5F7F5",
    surface: "#FFFFFF",
    fg: "#162521",
    muted: "#4C6058",
    border: "#DCE4DE",
    danger: "#A33737",
  },
  dark: {
    bg: "#111615",
    surface: "#1A211F",
    fg: "#F2F7F4",
    muted: "#B0C1B8",
    border: "#35433E",
    danger: "#FFB5A8",
  },
};
