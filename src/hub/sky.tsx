import type { ReactNode } from "react";
import { Platform, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { layout, spacing, typography } from "./design";
import { CountText } from "./count-text";
import { Touch, ValueText } from "./motion";
import { useSkyInk } from "./scene";
import { Icon, type IconName } from "./icons";
import { useColors } from "./theme";

function useInk() {
  const c = useColors();
  return useSkyInk() ?? { ink: c.fg, soft: c.muted, well: c.track };
}

/** The one number a screen is about, standing on the sky. */
export function SkyFigure({
  value,
  format,
  unit,
  detail,
  progress,
  label,
}: {
  value: number;
  format: (value: number) => string;
  unit?: string;
  detail?: ReactNode;
  /** 0 to 1. With a label, screen readers hear one progress value. */
  progress?: number;
  label?: string;
}) {
  const { ink } = useInk();
  const { width } = useWindowDimensions();
  // Browsers do not shrink text to fit, so a long balance picks its own size.
  const room = Math.min(width, layout.maxWidth) - 2 * layout.gutter;
  const length = format(value).length + (unit ? (unit.length + 1) * 0.4 : 0);
  const fitted = Math.min(1, room / (length * typography.figure.fontSize * 0.6));
  const measured = label !== undefined && progress !== undefined;
  return (
    <View
      accessible={measured}
      accessibilityRole={measured ? "progressbar" : undefined}
      accessibilityLabel={label}
      accessibilityValue={
        measured
          ? {
              min: 0,
              max: 100,
              now: Math.round(Math.min(1, Math.max(0, progress)) * 100),
            }
          : undefined
      }
    >
      <CountText
        value={value}
        format={format}
        unit={unit}
        unitStyle={typography.section}
        numberOfLines={1}
        adjustsFontSizeToFit
        maxFontSizeMultiplier={1.3}
        style={[
          typography.figure,
          { color: ink },
          Platform.OS === "web" && {
            fontSize: typography.figure.fontSize * fitted,
          },
        ]}
      />
      {typeof detail === "string" ? <SkyText>{detail}</SkyText> : detail}
    </View>
  );
}

/** How the day stands, in one line under "Today". */
export function SkyDay({
  progress,
  headline,
  detail,
}: {
  progress: number | null;
  headline: string;
  detail: string;
}) {
  const { ink, soft } = useInk();
  return (
    <View
      accessible
      accessibilityRole={progress === null ? "text" : "progressbar"}
      accessibilityLabel={headline + ". " + detail}
      accessibilityValue={
        progress === null
          ? undefined
          : { min: 0, max: 100, now: Math.round(progress * 100) }
      }
      style={styles.day}
    >
      <ValueText
        value={progress ?? 0}
        maxFontSizeMultiplier={1.4}
        style={[typography.section, { color: ink }]}
      >
        {headline}
      </ValueText>
      <Text style={[typography.body, { color: soft, flexShrink: 1 }]}>{detail}</Text>
    </View>
  );
}

export function SkyText({ children }: { children: ReactNode }) {
  const { soft } = useInk();
  return (
    <Text style={[typography.body, styles.text, { color: soft }]}>{children}</Text>
  );
}

/** A quiet action on the sky, such as changing the goal beside its number. */
export function SkyButton({
  title,
  label = title,
  icon,
  onPress,
}: {
  title: string;
  label?: string;
  icon: IconName;
  onPress: () => void;
}) {
  const { ink, well } = useInk();
  return (
    <Touch
      feedback
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={styles.target}
    >
      <View style={[styles.pill, { backgroundColor: well }]}>
        <Icon name={icon} size={16} color={ink} />
        <Text style={[typography.label, { color: ink, flexShrink: 1 }]}>{title}</Text>
      </View>
    </Touch>
  );
}

const styles = StyleSheet.create({
  text: { maxWidth: 320 },
  day: {
    flexDirection: "row",
    alignItems: "baseline",
    flexWrap: "wrap",
    columnGap: spacing.sm,
  },
  target: {
    minHeight: layout.touchTarget,
    justifyContent: "center",
    alignSelf: "flex-start",
    maxWidth: "100%",
  },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: spacing.sm,
    borderRadius: 18,
  },
});
