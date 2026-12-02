import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { layout, spacing, typography } from "./design";
import { Icon, type IconName } from "./icons";
import { Touch } from "./motion";
import { ToggleSwitch } from "./toggle-switch";
import { Page, run, useColors } from "./ui";

export function SettingsPage({
  title,
  onBack,
  children,
}: {
  title: string;
  onBack?: () => void;
  children: React.ReactNode;
}) {
  return (
    <Page
      narrow title={title} onBack={onBack} backLabel="Back to Settings"
    >
      {children}
    </Page>
  );
}

export function SettingsGroup({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  const c = useColors();
  return (
    <View style={styles.group}>
      <Text accessibilityRole="header" style={[styles.heading, { color: c.muted }]}>
        {title}
      </Text>
      <View style={[styles.rows, { backgroundColor: c.surface, borderColor: c.border }]}>
        {React.Children.toArray(children).map((child, index) => (
          <View key={index} style={index > 0 ? { borderTopWidth: StyleSheet.hairlineWidth, borderColor: c.border } : undefined}>
            {child}
          </View>
        ))}
      </View>
    </View>
  );
}

export function SettingsRow({
  title,
  icon,
  value,
  chevron = false,
  checked,
  onPress,
}: {
  title: string;
  icon: IconName;
  value?: string;
  chevron?: boolean;
  checked?: boolean;
  onPress: () => unknown;
}) {
  const c = useColors();
  return (
    <Touch
      accessibilityRole={checked === undefined ? "button" : "radio"}
      accessibilityLabel={value ? `${title}, ${value}` : title}
      accessibilityState={checked === undefined ? undefined : { checked }}
      onPress={() => run(onPress)}
      feedback={checked !== undefined}
      style={[styles.row, { backgroundColor: c.surface }]}
    >
      <Icon name={icon} color={c.fg} size={19} />
      <Text style={[styles.label, { color: c.fg }]}>{title}</Text>
      {value && (
        <Text style={[styles.value, { color: c.muted }]}>{value}</Text>
      )}
      {chevron && <Icon name="next" color={c.muted} size={16} />}
      {checked && <Icon name="check" color={c.accent} size={19} />}
    </Touch>
  );
}

export function SettingsToggle({
  title,
  icon,
  enabled,
  onChange,
}: {
  title: string;
  icon: IconName;
  enabled: boolean;
  onChange: (enabled: boolean) => unknown;
}) {
  const c = useColors();
  return (
    <View style={[styles.row, { backgroundColor: c.surface }]}>
      <Icon name={icon} color={c.fg} size={19} />
      <Text style={[styles.label, { color: c.fg }]}>{title}</Text>
      <ToggleSwitch
        label={title}
        value={enabled}
        onValueChange={(value) => run(() => onChange(value))}
      />
    </View>
  );
}

export function SettingsIconButton({
  icon,
  label,
  disabled = false,
  onPress,
}: {
  icon: IconName;
  label: string;
  disabled?: boolean;
  onPress: () => unknown;
}) {
  const c = useColors();
  return (
    <Touch
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={() => run(onPress)}
      style={styles.iconButton}
    >
      <Icon name={icon} color={c.fg} size={19} />
    </Touch>
  );
}

const styles = StyleSheet.create({
  group: { gap: 8 },
  heading: {
    fontSize: 14,
    fontWeight: "600",
    paddingHorizontal: 4,
  },
  rows: { borderWidth: 1, borderRadius: layout.radius, padding: spacing.xs },
  row: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 56,
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: layout.controlRadius,
  },
  label: { flex: 1, ...typography.body, fontWeight: "600" },
  value: { maxWidth: "37%", textAlign: "right", fontSize: 13 },
  iconButton: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
  },
});
