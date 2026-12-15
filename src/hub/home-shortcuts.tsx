import { ActionSheet } from "./action-sheet";
import { router } from "expo-router";
import { useState } from "react";
import { StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useTodayAgenda } from "../reminders/today-agenda";
import { layout, spacing, typography } from "./design";
import { Icon } from "./icons";
import { Reveal, Touch } from "./motion";
import { settings, useHub } from "./storage";
import { SymbolIcon } from "./symbols";
import { useColors } from "./ui";

export function HomeShortcuts({
  includeReminders = true,
}: {
  includeReminders?: boolean;
}) {
  const c = useColors();
  const rows = useHub((s) => s.rows);
  const { dashboard } = settings(rows);
  const { today, open } = useTodayAgenda();
  const { width, fontScale } = useWindowDimensions();
  const [expanded, setExpanded] = useState(false);
  const focusVisible =
    !dashboard.hidden.includes("wellbeing.focus") &&
    !dashboard.widgets.includes("wellbeing.focus");
  const actions = [
    {
      label: "Add reminder",
      icon: "calendar",
      go: () => router.push({ pathname: "/edit", params: { date: today } }),
    },
    { label: "Log water", icon: "water", go: () => router.push("/water") },
    { label: "New note", icon: "note", go: () => router.push("/note") },
  ] as const;
  const primary = [
    ...(includeReminders
      ? [
          {
            label: "Reminders",
            hint: open + " open",
            symbol: "checklist" as const,
            go: () => router.push("/reminders"),
          },
        ]
      : []),
    ...(focusVisible
      ? [
          {
            label: "Start focus",
            hint: "25 min",
            symbol: "timer" as const,
            go: () =>
              router.push({
                pathname: "/wellbeing",
                params: { section: "focus" },
              }),
          },
        ]
      : []),
  ];
  const extra = (
    <Reveal style={styles.grid}>
      {actions.map((item) => (
        <Touch
          key={item.label}
          accessibilityRole="button"
          accessibilityLabel={item.label}
          onPress={() => {
            setExpanded(false);
            item.go();
          }}
          style={[styles.action, { backgroundColor: c.wash }]}
        >
          <Icon name={item.icon} size={16} color={c.accent} />
          <Text
            style={[typography.label, { color: c.accent, textAlign: "center" }]}
          >
            {item.label}
          </Text>
        </Touch>
      ))}
    </Reveal>
  );
  const collapsible = includeReminders && primary.length === 2;
  return (
    <View style={{ gap: spacing.sm }}>
      <View style={styles.header}>
        <Text
          accessibilityRole="header"
          style={[typography.subheading, { color: c.fg }]}
        >
          Shortcuts
        </Text>
        <Text
          style={[typography.label, { color: c.muted, marginStart: "auto" }]}
        >
          Offline ready
        </Text>
        {collapsible && (
          <Touch
            accessibilityRole="button"
            tooltip
            accessibilityLabel="More shortcuts"
            accessibilityState={{ expanded }}
            onPress={() => setExpanded((value) => !value)}
            style={styles.more}
          >
            <Icon name={expanded ? "up" : "more"} size={18} color={c.muted} />
          </Touch>
        )}
      </View>
      {primary.length > 0 && (
        <View style={styles.grid}>
          {primary.map((item) => (
            <Touch
              key={item.label}
              accessibilityRole="button"
              accessibilityLabel={item.label}
              onPress={item.go}
              style={[
                styles.tile,
                {
                  backgroundColor: c.surface,
                  borderColor: c.border,
                  flexBasis: width / fontScale < 350 ? "100%" : "46%",
                },
              ]}
            >
              <View style={[styles.icon, { backgroundColor: c.wash }]}>
                <SymbolIcon
                  name={item.symbol}
                  size={18}
                  color={item.symbol === "timer" ? c.success : c.accent}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[typography.button, { color: c.fg }]}>
                  {item.label}
                </Text>
                <Text style={[typography.caption, { color: c.muted }]}>
                  {item.hint}
                </Text>
              </View>
            </Touch>
          ))}
        </View>
      )}
      {!collapsible
        ? extra
        : expanded && (
            <ActionSheet
              title="More shortcuts"
              closeLabel="Close shortcuts"
              onClose={() => setExpanded(false)}
            >
              {extra}
            </ActionSheet>
          )}
    </View>
  );
}
const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    paddingHorizontal: spacing.xs,
    gap: spacing.sm,
  },
  more: {
    width: 44,
    height: 44,
    marginVertical: -11,
    marginEnd: -10,
    alignItems: "center",
    justifyContent: "center",
  },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
  tile: {
    flexGrow: 1,
    flexDirection: "row",
    alignItems: "center",
    borderRadius: layout.radius,
    borderWidth: 1,
    padding: spacing.md,
    gap: spacing.md,
  },
  icon: {
    width: 36,
    height: 36,
    borderRadius: layout.controlRadius,
    alignItems: "center",
    justifyContent: "center",
  },
  action: {
    flexGrow: 1,
    flexBasis: 90,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.xs,
    padding: spacing.sm,
    borderRadius: layout.controlRadius,
  },
});
