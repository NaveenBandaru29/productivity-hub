import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { fonts, layout, spacing, typography } from "./design";
import type { IconName } from "./icons";
import { SymbolIcon, type SymbolName } from "./symbols";
import { Touch } from "./motion";
import { ToggleSwitch } from "./toggle-switch";
import { IconTile, Page, run, useColors } from "./ui";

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
      compact
      narrow
      title={title}
      onBack={onBack}
      backLabel="Back to Settings"
    >
      {children}
    </Page>
  );
}

export function SettingsCard({
  title,
  children,
}: {
  title?: string;
  children: React.ReactNode;
}) {
  const c = useColors();
  return (
    <View
      style={[
        styles.rows,
        {
          padding: spacing.lg,
          gap: spacing.md,
          backgroundColor: c.surface,
          borderColor: c.border,
        },
      ]}
    >
      {title && (
        <Text
          accessibilityRole="header"
          style={[typography.subheading, { color: c.fg }]}
        >
          {title}
        </Text>
      )}
      {children}
    </View>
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
  // Keep draggable rows in the same coordinate space for measuring drop positions.
  const items = React.Children.toArray(children);
  return (
    <View style={styles.group}>
      <Text
        accessibilityRole="header"
        style={[styles.heading, { color: c.muted }]}
      >
        {title}
      </Text>
      <View
        style={[
          styles.rows,
          { backgroundColor: c.surface, borderColor: c.border },
        ]}
      >
        {items.map((child, index) => (
          <React.Fragment
            key={React.isValidElement(child) ? (child.key ?? index) : index}
          >
            {index > 0 && (
              <View style={{ height: 1, backgroundColor: c.border }} />
            )}
            {child}
          </React.Fragment>
        ))}
      </View>
    </View>
  );
}

export function SettingsRow({
  title,
  icon,
  value,
  checked,
  numeric = false,
  onPress,
}: {
  title: string;
  icon: SymbolName;
  value?: string;
  checked?: boolean;
  numeric?: boolean;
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
      <View style={[styles.tile, { backgroundColor: c.wash }]}>
        <SymbolIcon name={icon} size={18} color={c.fg} />
      </View>
      <Text style={[styles.label, { color: c.fg }]}>{title}</Text>
      {value && (
        <Text
          style={[
            numeric ? typography.numeric : typography.caption,
            styles.value,
            { color: c.muted },
          ]}
        >
          {value}
        </Text>
      )}
      {checked !== undefined ? (
        <View
          style={[
            styles.mark,
            {
              borderColor: checked ? c.accent : c.border,
              backgroundColor: checked ? c.accent : c.surface,
            },
          ]}
        >
          {checked && (
            <SymbolIcon
              name="check"
              color={c.dark ? "#000000" : "#FFFFFF"}
              size={16}
            />
          )}
        </View>
      ) : (
        <SymbolIcon name="next" color={c.muted} size={20} />
      )}
    </Touch>
  );
}

export function SettingsToggle({
  title,
  compact = false,
  icon,
  enabled,
  onChange,
}: {
  title: string;
  compact?: boolean;
  icon: IconName;
  enabled: boolean;
  onChange: (enabled: boolean) => unknown;
}) {
  const c = useColors();
  return (
    <View style={[styles.toggleRow, compact && { paddingHorizontal: 0, paddingVertical: 0, minHeight: 44 }]}>
      {!compact && <IconTile icon={icon} size={34} />}
      <Text style={[compact ? typography.body : typography.bodyStrong, { color: c.fg, flex: 1 }]}>
        {title}
      </Text>
      <ToggleSwitch
        label={title}
        value={enabled}
        onValueChange={(value) => run(() => onChange(value))}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md + 2,
  },
  group: { gap: spacing.sm },
  heading: {
    ...typography.eyebrow,
    paddingHorizontal: spacing.xs,
    textTransform: "uppercase",
  },
  rows: { borderWidth: 1, borderRadius: layout.radius, overflow: "hidden" },
  tile: {
    width: 32,
    height: 32,
    borderRadius: layout.controlRadius,
    alignItems: "center",
    justifyContent: "center",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 56,
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  label: { flex: 1, ...typography.button, fontFamily: fonts.medium },
  value: { maxWidth: "36%", textAlign: "right", marginEnd: -8 },
  mark: {
    borderWidth: 1,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
});
