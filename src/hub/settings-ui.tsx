import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { layout, spacing, typography } from "./design";
import { Icon, type IconName } from "./icons";
import { Touch } from "./motion";
import { ToggleSwitch } from "./toggle-switch";
import { GroupLabel, IconTile, Page, run, useColors } from "./ui";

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
    <Page narrow title={title} onBack={onBack} backLabel="Back to Settings">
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
  const items = React.Children.toArray(children);
  return (
    <View style={styles.group}>
      <GroupLabel style={styles.heading}>{title}</GroupLabel>
      <View
        style={[
          styles.rows,
          { backgroundColor: c.surface, borderColor: c.border },
        ]}
      >
        {items.map((child, index) => (
          <View key={index}>
            {index > 0 && (
              <View
                style={[styles.separator, { backgroundColor: c.border }]}
              />
            )}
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
      style={styles.row}
    >
      <IconTile icon={icon} size={34} />
      <Text style={[styles.label, { color: c.fg }]}>{title}</Text>
      {value && (
        <Text numberOfLines={1} style={[styles.value, { color: c.muted }]}>
          {value}
        </Text>
      )}
      {checked && (
        <View style={[styles.mark, { backgroundColor: c.accentFill }]}>
          <Icon name="check" color={c.onAccent} size={13} />
        </View>
      )}
      {chevron && <Icon name="next" color={c.muted} size={16} />}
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
    <View style={styles.row}>
      <IconTile icon={icon} size={34} />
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
      style={[styles.iconButton, { backgroundColor: c.bg }]}
    >
      <Icon name={icon} color={c.fg} size={18} />
    </Touch>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
  heading: {
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.xs,
  },
  rows: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: layout.radius,
    overflow: "hidden",
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    marginStart: spacing.md,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    // minHeight: 66,
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md + 2,
  },
  label: { flex: 1, ...typography.bodyStrong },
  value: { maxWidth: "40%", textAlign: "right", ...typography.caption },
  mark: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  iconButton: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 20,
  },
});
