import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { fonts, spacing, typography } from "../hub/design";
import { Icon, type IconName } from "../hub/icons";
import { SlidingHighlight, Touch, useQuietMotion } from "../hub/motion";
import { IconTile, run, useColors } from "../hub/ui";
import { AppIcon } from "./app-icon";

type Choice<T> = { value: T; label: string; icon?: IconName };

export function Choices<T extends string>({
  options,
  value,
  onChange,
  label,
  sliding = false,
  scrollable = false,
}: {
  options: readonly Choice<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  sliding?: boolean;
  scrollable?: boolean;
}) {
  const c = useColors();
  const [width, setWidth] = useState(0);
  const index = options.findIndex((option) => option.value === value);
  const slot = options.length ? width / options.length : 0;
  const choices = options.map((option) => {
    const selected = value === option.value;
    const color = selected ? c.accent : c.muted;
    return (
      <Touch
        key={option.value}
        accessibilityRole={sliding ? "tab" : "radio"}
        accessibilityLabel={option.label}
        accessibilityState={sliding ? { selected } : { checked: selected }}
        aria-selected={sliding ? selected : undefined}
        feedback
        onPress={() => onChange(option.value)}
        style={[
          styles.choice,
          sliding && styles.tab,
          scrollable && styles.scrollChoice,
          selected &&
            (!sliding || !slot) && {
              backgroundColor: c.wash,
              borderColor: c.accent,
              borderWidth: 1,
            },
        ]}
      >
        {option.icon && <Icon name={option.icon} color={color} size={16} />}
        <Text style={[styles.choiceLabel, { color }]}>{option.label}</Text>
      </Touch>
    );
  });
  if (scrollable) {
    return (
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={label}
        style={[
          styles.choices,
          { backgroundColor: c.surface, borderColor: c.border },
        ]}
      >
        <ScrollView
          horizontal
          nestedScrollEnabled
          keyboardShouldPersistTaps="handled"
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.scrollChoices}
        >
          {choices}
        </ScrollView>
      </View>
    );
  }
  return (
    <View
      accessibilityRole={sliding ? "tablist" : "radiogroup"}
      accessibilityLabel={label}
      style={[
        styles.choices,
        { backgroundColor: c.surface, borderColor: c.border },
      ]}
    >
      <View
        style={styles.choicesRow}
        onLayout={
          sliding ? (event) => setWidth(event.nativeEvent.layout.width) : undefined
        }
      >
        {sliding && slot > 0 && index >= 0 && (
          <SlidingHighlight
            index={index}
            slot={slot}
            testID="wellbeing-tab-highlight"
            style={[
              styles.tabHighlight,
              {
                width: Math.max(0, slot - 6),
                backgroundColor: c.wash,
                borderColor: c.border,
              },
            ]}
          />
        )}
        {choices}
      </View>
    </View>
  );
}

export function CardHeading({
  icon,
  packageName,
  title,
  detail,
}: {
  icon: IconName;
  packageName?: string;
  title: string;
  detail?: string;
}) {
  const c = useColors();
  return (
    <View style={styles.heading}>
      {packageName ? (
        <AppIcon packageName={packageName} size={40} fallback={icon} />
      ) : (
        <IconTile icon={icon} size={40} />
      )}
      <View style={styles.grow}>
        <Text accessibilityRole="header" style={[styles.title, { color: c.fg }]}>
          {title}
        </Text>
        {detail && <Text style={[styles.detail, { color: c.muted }]}>{detail}</Text>}
      </View>
    </View>
  );
}

export function StatusRow({
  icon,
  title,
  detail,
}: {
  icon: IconName;
  title: string;
  detail?: string;
}) {
  const c = useColors();
  return (
    <View style={styles.heading}>
      <IconTile icon={icon} size={34} />
      <View style={styles.grow}>
        <Text style={[styles.rowTitle, { color: c.fg }]}>{title}</Text>
        {detail && <Text style={[styles.detail, { color: c.muted }]}>{detail}</Text>}
      </View>
    </View>
  );
}

export function ActionRow({
  icon,
  packageName,
  title,
  detail,
  value,
  label,
  selected,
  onPress,
}: {
  icon?: IconName;
  packageName?: string;
  title: string;
  detail?: string;
  value?: string;
  label?: string;
  selected?: boolean;
  onPress: () => unknown;
}) {
  const c = useColors();
  return (
    <Touch
      accessibilityRole="button"
      accessibilityLabel={
        label ?? [title, detail, value].filter(Boolean).join(", ")
      }
      accessibilityState={selected === undefined ? undefined : { selected }}
      feedback
      onPress={() => run(onPress)}
      style={[
        styles.action,
        {
          backgroundColor: selected ? c.wash : c.surface,
          borderColor: selected ? c.accent : c.border,
        },
      ]}
    >
      {packageName ? (
        <AppIcon packageName={packageName} fallback={icon} />
      ) : (
        icon && <IconTile icon={icon} size={34} />
      )}
      <View style={styles.grow}>
        <Text style={[styles.rowTitle, { color: c.fg }]}>{title}</Text>
        {detail && <Text style={[styles.detail, { color: c.muted }]}>{detail}</Text>}
      </View>
      {value && <Text style={[styles.value, { color: c.muted }]}>{value}</Text>}
      <Icon name="next" color={c.muted} size={15} />
    </Touch>
  );
}

export function ProgressMeter({
  value,
  label,
  warning = false,
}: {
  value: number;
  label: string;
  warning?: boolean;
}) {
  const c = useColors();
  const quiet = useQuietMotion();
  const fraction = Math.min(1, Math.max(0, value));
  const progress = useSharedValue(quiet ? fraction : 0);
  useEffect(() => {
    progress.value = quiet
      ? fraction
      : withTiming(fraction, {
          duration: 260,
          easing: Easing.out(Easing.cubic),
        });
  }, [fraction, progress, quiet]);
  const fill = useAnimatedStyle(() => ({
    transform: [{ scaleX: progress.value }],
  }));
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(fraction * 100) }}
      style={[styles.track, { backgroundColor: c.border }]}
    >
      <Animated.View
        style={[
          styles.fill,
          {
            backgroundColor: warning ? c.warning : c.accent,
            transformOrigin: "left center",
          },
          quiet ? { transform: [{ scaleX: fraction }] } : fill,
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  choices: {
    padding: 4,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 18,
  },
  scrollChoices: { gap: 4, alignItems: "center" },
  scrollChoice: { flex: 0, minHeight: 42, paddingHorizontal: spacing.md },
  choicesRow: { flexDirection: "row", flexWrap: "wrap", gap: 4 },
  tab: { minWidth: 0, minHeight: 42, flexWrap: "wrap" },
  tabHighlight: {
    position: "absolute",
    start: 3,
    top: 3,
    bottom: 3,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
  },
  choice: {
    flex: 1,
    minWidth: 76,
    minHeight: 42,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm + 2,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 7,
  },
  choiceLabel: {
    flexShrink: 1,
    fontFamily: fonts.semibold,
    fontSize: 14,
    textAlign: "center",
  },
  heading: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  grow: { flex: 1, minWidth: 0, gap: 3 },
  title: typography.section,
  detail: typography.caption,
  rowTitle: typography.subheading,
  action: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    minHeight: 64,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 18,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
  },
  value: {
    maxWidth: "32%",
    textAlign: "right",
    fontSize: 13,
    fontVariant: ["tabular-nums"],
  },
  track: { height: 8, borderRadius: 999, overflow: "hidden" },
  fill: { height: "100%", borderRadius: 999 },
});
