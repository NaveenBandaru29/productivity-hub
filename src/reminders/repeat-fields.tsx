import { StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { layout, spacing, typography } from "../hub/design";
import { Touch } from "../hub/motion";
import { Label, useColors } from "../hub/ui";
import { localDay, type Rule } from "./model";

export const repeatLabels = {
  once: "Never",
  daily: "Daily",
  weekly: "Weekly",
  monthly: "Monthly",
} as const;
function initialRule(kind: Rule["kind"], date: string): Rule {
  if (kind === "weekly") return { kind, days: [localDay(date).getDay()] };
  if (kind === "monthly") return { kind, day: 1 };
  return { kind };
}
function Choice({
  title,
  active,
  onPress,
  day = false,
}: {
  title: string;
  active: boolean;
  onPress: () => void;
  day?: boolean;
}) {
  const c = useColors();
  return (
    <Touch
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ selected: active }}
      aria-pressed={active}
      feedback
      onPress={onPress}
      style={[
        styles.choice,
        day && { marginHorizontal: 1 },
        {
          backgroundColor: active ? c.wash : c.surface,
          borderColor: active ? c.accent : day ? "transparent" : c.border,
        },
      ]}
    >
      <Text
        style={[
          day ? typography.numeric : typography.label,
          { color: active ? c.accent : c.fg, textAlign: "center" },
        ]}
      >
        {title}
      </Text>
    </Touch>
  );
}

export function RepeatFields({
  rule,
  date,
  onChange,
}: {
  rule: Rule;
  date: string;
  onChange: (rule: Rule) => void;
}) {
  const { width, fontScale } = useWindowDimensions();
  const small = width / fontScale < 370;
  const columns = width / fontScale < 320 ? 4 : 7;
  const days =
    rule.kind === "weekly"
      ? ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
      : Array.from({ length: 31 }, (_, i) => String(i + 1));
  return (
    <>
      <View style={styles.options}>
        {(["once", "daily", "weekly", "monthly"] as const).map((kind) => (
          <View
            key={kind}
            style={{ flexGrow: 1, flexBasis: small ? "45%" : "21%" }}
          >
            <Choice
              title={repeatLabels[kind]}
              active={rule.kind === kind}
              onPress={() => onChange(initialRule(kind, date))}
            />
          </View>
        ))}
      </View>
      {(rule.kind === "weekly" || rule.kind === "monthly") && (
        <>
          <Label small>
            {rule.kind === "weekly" ? "Repeat on" : "Day of each month"}
          </Label>
          <View style={styles.days}>
            {days.map((title, i) => (
              <View
                key={title}
                style={{ width: columns === 7 ? "14.28%" : "25%" }}
              >
                <Choice
                  title={title}
                  day
                  active={
                    rule.kind === "monthly"
                      ? rule.day === i + 1
                      : rule.days.includes(i)
                  }
                  onPress={() => {
                    if (rule.kind === "monthly")
                      return onChange({ ...rule, day: i + 1 });
                    const selected = rule.days.includes(i)
                      ? rule.days.filter((v) => v !== i)
                      : [...rule.days, i];
                    if (selected.length) onChange({ ...rule, days: selected });
                  }}
                />
              </View>
            ))}
          </View>
        </>
      )}
    </>
  );
}
const styles = StyleSheet.create({
  options: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs },
  days: { flexDirection: "row", flexWrap: "wrap" },
  choice: {
    minHeight: layout.touchTarget,
    paddingVertical: spacing.xs,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderRadius: layout.controlRadius,
  },
});
