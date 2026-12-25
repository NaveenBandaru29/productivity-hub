import {
  useEffect,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";
import { StyleSheet, Text, View, useWindowDimensions } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { fonts, layout, spacing, typography } from "../hub/design";
import { Icon, type IconName } from "../hub/icons";
import {
  Reveal,
  SlidingHighlight,
  StateIcon,
  slideTiming,
  Touch,
  useQuietMotion,
} from "../hub/motion";
import { InsightCard } from "../hub/insight-card";
import { Btn as Button, Field as Input, run, useColors } from "../hub/ui";
import { AppIcon } from "./app-icon";

export function Btn(props: ComponentProps<typeof Button>) {
  return <Button pill {...props} />;
}

export function Field(props: ComponentProps<typeof Input>) {
  const c = useColors();
  return (
    <Input
      {...props}
      style={[styles.input, { backgroundColor: c.surface }, props.style]}
    />
  );
}

export function Panel({
  title,
  children,
}: {
  title?: string;
  children: ReactNode;
}) {
  const c = useColors();
  return (
    <InsightCard>
      {title && (
        <Text
          accessibilityRole="header"
          style={[styles.title, { color: c.fg }]}
        >
          {title}
        </Text>
      )}
      {children}
    </InsightCard>
  );
}

function Tile({ icon }: { icon: IconName }) {
  const c = useColors();
  return (
    <View style={[styles.tile, { backgroundColor: c.wash }]}>
      <Icon name={icon} color={c.accent} size={17} />
    </View>
  );
}

type Choice<T> = { value: T; label: string; icon?: IconName };

export function Choices<T extends string>({
  options,
  value,
  onChange,
  label,
  sliding = false,
  main = false,
}: {
  options: readonly Choice<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  sliding?: boolean;
  main?: boolean;
}) {
  const c = useColors();
  const { fontScale } = useWindowDimensions();
  const [width, setWidth] = useState(0);
  const index = options.findIndex((option) => option.value === value);
  const slot = width / options.length;
  const highlight = c.dark ? c.track : c.surface;
  // On a 320 pt phone or with large text, the label needs the icon's room.
  const roomy = !sliding || !slot || slot / Math.min(fontScale, 1.3) >= 100;
  return (
    <View
      accessibilityRole={sliding ? "tablist" : "radiogroup"}
      accessibilityLabel={label}
      style={
        sliding && [
          styles.choices,
          {
            backgroundColor: main ? (c.dark ? c.surface : c.track) : c.wash,
            borderColor: c.border,
          },
        ]
      }
    >
      <View
        style={sliding ? styles.choicesRow : styles.wrap}
        onLayout={
          sliding ? (e) => setWidth(e.nativeEvent.layout.width) : undefined
        }
      >
        {sliding && slot > 0 && index >= 0 && (
          <SlidingHighlight
            index={index}
            slot={slot}
            testID={main ? "wellbeing-tab-highlight" : undefined}
            style={[
              styles.tabHighlight,
              { width: slot, backgroundColor: highlight },
            ]}
          />
        )}
        {options.map((option, i) => {
          const selected = index === i;
          const color = sliding
            ? selected
              ? c.fg
              : c.muted
            : selected
              ? c.onSelected
              : c.fg;
          return (
            <Touch
              key={option.value}
              accessibilityRole={sliding ? "tab" : "radio"}
              accessibilityLabel={option.label}
              accessibilityState={
                sliding ? { selected } : { checked: selected }
              }
              aria-selected={sliding ? selected : undefined}
              feedback
              onPress={() => onChange(option.value)}
              style={[
                styles.choice,
                sliding ? styles.tab : styles.chip,
                !sliding && {
                  backgroundColor: selected ? c.selected : c.surface,
                  borderColor: selected ? c.selected : c.border,
                },
                sliding && selected && !slot && { backgroundColor: highlight },
              ]}
            >
              {option.icon && roomy && (
                <Icon name={option.icon} color={color} size={15} />
              )}
              <Text
                // Sliding tabs share the track equally; keep labels on one line
                // at large text sizes instead of letting them collide.
                numberOfLines={sliding ? 1 : undefined}
                maxFontSizeMultiplier={sliding ? 1.3 : undefined}
                adjustsFontSizeToFit={sliding}
                minimumFontScale={0.8}
                style={[
                  styles.choiceLabel,
                  {
                    color,
                    fontFamily: selected ? fonts.semibold : fonts.medium,
                  },
                ]}
              >
                {option.label}
              </Text>
            </Touch>
          );
        })}
      </View>
    </View>
  );
}

export function Disclosure({
  title,
  icon,
  summary,
  children,
}: {
  title: string;
  icon: IconName;
  summary?: string;
  children: ReactNode;
}) {
  const c = useColors();
  const [open, setOpen] = useState(false);
  return (
    <Panel>
      <Touch
        accessibilityRole="button"
        accessibilityLabel={title}
        accessibilityState={{ expanded: open }}
        feedback
        onPress={() => setOpen(!open)}
        style={styles.disclosure}
      >
        <View style={styles.grow}>
          <CardHeading title={title} icon={icon} />
        </View>
        {summary && (
          <Text style={[typography.label, { color: c.muted }]}>{summary}</Text>
        )}
        <StateIcon rotate active={open}>
          <Icon name="down" size={16} color={c.muted} />
        </StateIcon>
      </Touch>
      {open && <Reveal style={{ gap: spacing.md }}>{children}</Reveal>}
    </Panel>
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
        <Tile icon={icon} />
      )}
      <View style={styles.grow}>
        <Text
          accessibilityRole="header"
          style={[styles.title, { color: c.fg }]}
        >
          {title}
        </Text>
        {detail && (
          <Text style={[styles.detail, { color: c.muted }]}>{detail}</Text>
        )}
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
      <Tile icon={icon} />
      <View style={styles.grow}>
        <Text style={[styles.rowTitle, { color: c.fg }]}>{title}</Text>
        {detail && (
          <Text style={[styles.detail, { color: c.muted }]}>{detail}</Text>
        )}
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
  danger = false,
  onPress,
}: {
  icon?: IconName;
  packageName?: string;
  title: string;
  detail?: string;
  value?: string;
  label?: string;
  selected?: boolean;
  danger?: boolean;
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
        danger && { minHeight: 44 },
        {
          backgroundColor: selected || danger ? c.wash : c.surface,
          borderColor: selected ? c.accent : c.border,
        },
      ]}
    >
      {packageName ? (
        <AppIcon packageName={packageName} fallback={icon} />
      ) : (
        icon &&
        (danger ? (
          <Icon name={icon} color={c.danger} size={17} />
        ) : (
          <Tile icon={icon} />
        ))
      )}
      <View style={styles.grow}>
        <Text style={[styles.rowTitle, { color: danger ? c.danger : c.fg }]}>
          {title}
        </Text>
        {detail && (
          <Text style={[styles.detail, { color: c.muted }]}>{detail}</Text>
        )}
      </View>
      {value && <Text style={[styles.value, { color: c.muted }]}>{value}</Text>}
      <Icon name="next" color={danger ? c.danger : c.muted} size={15} />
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
    progress.set(quiet ? fraction : withTiming(fraction, slideTiming));
  }, [fraction, progress, quiet]);
  const fill = useAnimatedStyle(() => ({
    transform: [{ scaleX: progress.get() }],
  }));
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(fraction * 100) }}
      style={[styles.track, { backgroundColor: c.track }]}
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
  input: {
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
  },
  tile: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  choices: { padding: 3, borderWidth: 1, borderRadius: 28 },
  choicesRow: { flexDirection: "row" },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  disclosure: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 44,
    gap: 8,
  },
  tab: { flex: 1, minWidth: 0, paddingHorizontal: 3 },
  chip: { borderWidth: 1, paddingHorizontal: 12, flexGrow: 1 },
  tabHighlight: {
    position: "absolute",
    start: 0,
    top: 0,
    bottom: 0,
    borderRadius: 24,
  },
  choice: {
    minHeight: 44,
    paddingVertical: 8,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 4,
  },
  choiceLabel: {
    ...typography.label,
    flexShrink: 1,
    textAlign: "center",
    letterSpacing: 0,
  },
  heading: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  grow: { flex: 1, minWidth: 0, gap: 3 },
  title: typography.subheading,
  detail: typography.caption,
  rowTitle: typography.button,
  action: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    minHeight: 64,
    borderWidth: 1,
    borderRadius: layout.radius,
    paddingHorizontal: spacing.lg,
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
