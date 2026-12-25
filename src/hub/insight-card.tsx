import { createContext, useContext, type ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { layout, spacing, typography } from "./design";
import { SymbolIcon, type SymbolName } from "./symbols";
import { Touch } from "./motion";
import { useColors } from "./theme";

/**
 * Set inside a surface that already draws the card, such as the expanded
 * Insights popup, so a report does not draw a second card inside it.
 */
export const InsightFrame = createContext<"card" | "flat">("card");

export function InsightCard({ children }: { children: ReactNode }) {
  const c = useColors();
  const flat = useContext(InsightFrame) === "flat";
  return (
    <View
      style={
        flat
          ? styles.flat
          : [styles.card, { backgroundColor: c.surface, borderColor: c.border }]
      }
    >
      {children}
    </View>
  );
}

export function ReportIcon({
  name,
  color,
}: {
  name: SymbolName;
  color: string;
}) {
  const c = useColors();
  return (
    <View style={[styles.icon, { backgroundColor: c.wash }]}>
      <SymbolIcon name={name} color={color} size={18} />
    </View>
  );
}

export function ReportLink({
  title,
  icon,
  label,
  onPress,
}: {
  title: string;
  icon: SymbolName;
  label: string;
  onPress: () => void;
}) {
  const c = useColors();
  return (
    <Touch
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={title}
      onPress={onPress}
      hitSlop={{ top: 4, bottom: 4 }}
      style={styles.heading}
    >
      <ReportIcon name={icon} color={c.fg} />
      <Text style={[typography.subheading, { color: c.fg, flex: 1 }]}>
        {title}
      </Text>
      <SymbolIcon name="next" size={18} color={c.muted} />
    </Touch>
  );
}
const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: layout.radius,
    padding: spacing.lg,
    gap: spacing.md,
  },
  flat: { gap: spacing.md },
  icon: {
    width: 36,
    height: 36,
    borderRadius: layout.controlRadius,
    alignItems: "center",
    justifyContent: "center",
  },
  heading: { flexDirection: "row", alignItems: "center", gap: spacing.md },
});
