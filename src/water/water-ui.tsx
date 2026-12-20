import { useState, type ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { layout, spacing, typography } from "../hub/design";
import { InsightCard } from "../hub/insight-card";
import { SlidingHighlight, Touch } from "../hub/motion";
import { useColors } from "../hub/theme";
import { SymbolIcon } from "../hub/symbols";

export function WaterCard({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  const c = useColors();
  return (
    <InsightCard>
      <View style={styles.head}>
        <Text
          accessibilityRole="header"
          style={[typography.subheading, { color: c.fg }]}
        >
          {title}
        </Text>
        {action}
      </View>
      {children}
    </InsightCard>
  );
}

export function WaterAction({
  title,
  icon,
  onPress,
  disabled,
  inverse = false,
}: {
  title: string;
  icon: "edit" | "add";
  onPress: () => void;
  disabled?: boolean;
  inverse?: boolean;
}) {
  const c = useColors();
  const color = inverse ? "#FFFFFF" : c.fg;
  return (
    <Touch
      accessibilityRole="button"
      accessibilityLabel={title}
      feedback
      disabled={disabled}
      onPress={onPress}
      style={styles.action}
    >
      <View
        style={[
          styles.pill,
          {
            backgroundColor: inverse ? "rgba(255,255,255,0.15)" : c.wash,
            borderColor: inverse ? "transparent" : c.border,
          },
        ]}
      >
        <SymbolIcon name={icon} color={color} size={16} />
        <Text style={[typography.label, { color, flexShrink: 1 }]}>
          {title}
        </Text>
      </View>
    </Touch>
  );
}

export function WaterSelector<T extends string>({
  options,
  value,
  onChange,
  label,
  variant = "tabs",
}: {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  variant?: "tabs" | "units" | "period";
}) {
  const c = useColors();
  const [width, setWidth] = useState(0);
  const slot = width / options.length;
  const index = options.findIndex((o) => o.value === value);
  const tabs = variant === "tabs",
    period = variant === "period";
  const active = period ? c.selected : c.dark ? c.track : c.surface;
  return (
    <View
      accessibilityRole={tabs ? "tablist" : "radiogroup"}
      accessibilityLabel={label}
      style={[
        styles.track,
        {
          backgroundColor: tabs ? (c.dark ? c.surface : c.track) : c.wash,
          borderColor: c.border,
        },
        period && styles.period,
      ]}
    >
      <View
        style={styles.options}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      >
        {slot > 0 && (
          <SlidingHighlight
            index={index}
            slot={slot}
            style={[styles.thumb, { width: slot, backgroundColor: active }]}
          />
        )}
        {options.map((o, i) => {
          const selected = i === index;
          return (
            <Touch
              key={o.value}
              feedback
              accessibilityRole={tabs ? "tab" : "radio"}
              accessibilityLabel={o.label}
              accessibilityState={tabs ? { selected } : { checked: selected }}
              aria-selected={tabs ? selected : undefined}
              onPress={() => onChange(o.value)}
              style={[
                styles.option,
                selected && !slot && { backgroundColor: active },
              ]}
            >
              {/* Each option gets a third of the track; at large text sizes a
                  word like "Analytics" would otherwise break mid-word or spill
                  into its neighbour. */}
              <Text
                numberOfLines={1}
                maxFontSizeMultiplier={1.3}
                adjustsFontSizeToFit
                minimumFontScale={0.8}
                style={[
                  period ? typography.label : typography.button,
                  {
                    textAlign: "center",
                    color: selected ? (period ? c.onSelected : c.fg) : c.muted,
                  },
                ]}
              >
                {o.label}
              </Text>
            </Touch>
          );
        })}
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  head: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  action: {
    minHeight: layout.touchTarget,
    alignSelf: "flex-start",
    justifyContent: "center",
    maxWidth: "100%",
  },
  pill: {
    flexDirection: "row",
    gap: spacing.xs,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderRadius: 24,
    alignItems: "center",
  },
  track: { borderWidth: 1, borderRadius: 32, padding: 3 },
  period: { width: 164, maxWidth: "100%" },
  options: { flexDirection: "row" },
  thumb: {
    position: "absolute",
    start: 0,
    top: 0,
    bottom: 0,
    borderRadius: 28,
  },
  option: {
    flex: 1,
    minWidth: 0,
    minHeight: layout.touchTarget,
    paddingVertical: spacing.sm,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 28,
  },
});
