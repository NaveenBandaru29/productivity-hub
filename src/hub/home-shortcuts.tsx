import { router, type Href } from "expo-router";
import { StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useTodayAgenda } from "../reminders/today-agenda";
import { layout, spacing, typography, type Hue } from "./design";
import { Touch } from "./motion";
import { settings, useHub } from "./storage";
import type { SymbolName } from "./symbols";
import { HueTile, useColors } from "./ui";

/** One tap to the things people start most. Every action is always visible. */
export function HomeShortcuts({
  includeReminders = true,
}: {
  includeReminders?: boolean;
}) {
  const c = useColors();
  const rows = useHub((s) => s.rows);
  const { dashboard } = settings(rows);
  const { today } = useTodayAgenda();
  const { width, fontScale } = useWindowDimensions();
  const shown = (id: string) =>
    dashboard.widgets.includes(id) && !dashboard.hidden.includes(id);
  const actions: {
    label: string;
    icon: SymbolName;
    hue: Hue;
    to: Href;
  }[] = [
    {
      label: "Add reminder",
      icon: "bell",
      hue: "blue",
      to: { pathname: "/edit", params: { date: today } },
    },
    { label: "Log water", icon: "water", hue: "sky", to: "/water" },
    { label: "New note", icon: "note", hue: "rose", to: "/note" },
  ];
  // Focus has a widget of its own, and Settings can turn the shortcut off.
  if (
    !dashboard.hidden.includes("wellbeing.focus") &&
    !dashboard.widgets.includes("wellbeing.focus")
  )
    actions.push({
      label: "Start focus",
      icon: "timer",
      hue: "teal",
      to: { pathname: "/wellbeing", params: { section: "focus" } },
    });
  if (includeReminders && !shown("reminders.today"))
    actions.push({
      label: "Reminders",
      icon: "checklist",
      hue: "blue",
      to: "/reminders",
    });
  return (
    <View style={{ gap: spacing.sm }}>
      <Text
        accessibilityRole="header"
        style={[typography.section, styles.heading, { color: c.fg }]}
      >
        Shortcuts
      </Text>
      <View style={styles.grid}>
        {actions.map((item) => (
          <Touch
            key={item.label}
            accessibilityRole="button"
            accessibilityLabel={item.label}
            onPress={() => router.push(item.to)}
            style={[
              styles.action,
              {
                backgroundColor: c.surface,
                borderColor: c.border,
                flexBasis: width / fontScale < 350 ? "46%" : 72,
              },
            ]}
          >
            <HueTile icon={item.icon} hue={item.hue} size={36} />
            <Text style={[typography.label, styles.label, { color: c.fg }]}>
              {item.label}
            </Text>
          </Touch>
        ))}
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  // As tall as a widget heading with a link, so the two line up side by side.
  heading: { paddingHorizontal: spacing.xs, lineHeight: layout.touchTarget },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  action: {
    flexGrow: 1,
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xs,
    borderRadius: layout.radius,
    borderWidth: 1,
  },
  label: { textAlign: "center" },
});
