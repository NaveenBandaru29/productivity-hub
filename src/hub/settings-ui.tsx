import React, { useState } from "react";
import { StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { fonts, layout, spacing, typography } from "./design";
import type { IconName } from "./icons";
import { SymbolIcon, type SymbolName } from "./symbols";
import { SlidingHighlight, Touch } from "./motion";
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
      <GroupLabel>{title}</GroupLabel>
      <View
        style={[
          styles.rows,
          { backgroundColor: c.surface },
        ]}
      >
        {items.map((child, index) => (
          <React.Fragment
            key={React.isValidElement(child) ? (child.key ?? index) : index}
          >
            {index > 0 && (
              <View style={[styles.divider, { backgroundColor: c.divider }]} />
            )}
            {child}
          </React.Fragment>
        ))}
      </View>
    </View>
  );
}

/** A group on the Settings index: a plain heading over ruled lines, no card. */
export function SettingsList({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  const c = useColors();
  const { width, fontScale } = useWindowDimensions();
  const beside = width / fontScale >= layout.tablet;
  return (
    <View style={[styles.list, beside && styles.listBeside]}>
      <Text
        accessibilityRole="header"
        style={[typography.section, beside && styles.listTitle, { color: c.fg }]}
      >
        {title}
      </Text>
      <View style={beside && { flex: 1 }}>
        {React.Children.toArray(children).map((child, index) => (
          <View
            key={React.isValidElement(child) ? (child.key ?? index) : index}
            style={{ borderTopWidth: 1, borderTopColor: c.border }}
          >
            {child}
          </View>
        ))}
      </View>
    </View>
  );
}

/** A choice of two or three made in place, without opening another page. */
export function SettingsChoice<T extends string>({
  title,
  icon,
  options,
  value,
  onChange,
}: {
  title: string;
  icon: SymbolName;
  options: readonly { value: T; label: string; name: string }[];
  value: T;
  onChange: (value: T) => unknown;
}) {
  const c = useColors();
  const [width, setWidth] = useState(0);
  const slot = (width - 8) / options.length;
  return (
    <View style={styles.choice}>
      <View style={styles.choiceHead}>
        <SymbolIcon name={icon} size={22} color={c.muted} />
        <Text style={[styles.label, { color: c.fg }]}>{title}</Text>
      </View>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={title}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        style={[styles.segments, { backgroundColor: c.track }]}
      >
        {width > 0 && (
          <SlidingHighlight
            index={options.findIndex((o) => o.value === value)}
            slot={slot}
            style={[
              styles.segmentOn,
              { width: slot, backgroundColor: c.dark ? c.accent : c.surface },
            ]}
          />
        )}
        {options.map((o) => {
          const on = o.value === value;
          return (
            <Touch
              key={o.value}
              feedback
              accessibilityRole="radio"
              accessibilityLabel={o.name}
              accessibilityState={{ checked: on }}
              onPress={() => {
                if (!on) run(() => onChange(o.value));
              }}
              style={styles.segment}
            >
              <Text
                style={[
                  typography.label,
                  on && { fontFamily: fonts.semibold },
                  { color: on ? (c.dark ? c.onPrimary : c.fg) : c.muted },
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

export function SettingsRow({
  title,
  icon,
  value,
  checked,
  numeric = false,
  plain = false,
  swatch,
  opens = true,
  onPress,
}: {
  /** Drawn on the page itself, inside a `SettingsList`. */
  plain?: boolean;
  /** A colour shown beside the value. */
  swatch?: string;
  /** Off for a row that acts at once instead of opening a page. */
  opens?: boolean;
  title: string;
  icon: SymbolName;
  value?: string;
  checked?: boolean;
  numeric?: boolean;
  onPress: () => unknown;
}) {
  const c = useColors();
  const { width, fontScale } = useWindowDimensions();
  // At the largest text sizes the value drops under the title, so neither breaks mid-word.
  const under = width / fontScale < 260;
  const shown = value && (
    <Text
      style={[
        numeric ? typography.numeric : typography.caption,
        !under && styles.value,
        { color: c.muted },
      ]}
    >
      {value}
    </Text>
  );
  return (
    <Touch
      accessibilityRole={checked === undefined ? "button" : "radio"}
      accessibilityLabel={value ? `${title}, ${value}` : title}
      accessibilityState={checked === undefined ? undefined : { checked }}
      onPress={() => run(onPress)}
      feedback={checked !== undefined}
      style={[styles.row, plain && styles.plainRow]}
    >
      {plain ? (
        <SymbolIcon name={icon} size={22} color={c.muted} />
      ) : (
        <View style={[styles.tile, { backgroundColor: c.wash }]}>
          <SymbolIcon name={icon} size={18} color={c.fg} />
        </View>
      )}
      {under ? (
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: c.fg }]}>{title}</Text>
          {shown}
        </View>
      ) : (
        <Text style={[styles.label, { color: c.fg }]}>{title}</Text>
      )}
      {swatch && (
        <View style={[styles.swatch, { backgroundColor: swatch, borderColor: c.border }]} />
      )}
      {!under && shown}
      {checked !== undefined ? (
        <View
          style={[
            styles.mark,
            {
              borderColor: checked ? c.accent : c.outline,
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
        opens && <SymbolIcon name="next" color={c.muted} size={20} />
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
  list: { gap: spacing.sm },
  listBeside: { flexDirection: "row", gap: spacing.xxl },
  listTitle: { width: 180, paddingTop: spacing.lg },
  plainRow: { minHeight: 60, paddingHorizontal: 0 },
  swatch: { width: 18, height: 18, borderRadius: 9, borderWidth: 1 },
  choice: { paddingVertical: spacing.lg, gap: spacing.md },
  choiceHead: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  segments: { flexDirection: "row", padding: 4, borderRadius: layout.controlRadius },
  segment: { flex: 1, minHeight: layout.touchTarget, alignItems: "center", justifyContent: "center", borderRadius: 10 },
  segmentOn: { position: "absolute", start: 4, top: 4, bottom: 4, borderRadius: 10 },
  divider: { height: 1, marginStart: spacing.lg },
  rows: { borderCurve: "continuous", borderRadius: layout.radius, overflow: "hidden" },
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
  title: { ...typography.button, fontFamily: fonts.medium },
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
