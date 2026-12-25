import { StyleSheet, Text, View } from "react-native";
import { layout, spacing, typography } from "../hub/design";
import { Touch } from "../hub/motion";
import { SymbolIcon, type SymbolName } from "../hub/symbols";
import { useColors } from "../hub/theme";
import { useSkyInk } from "../hub/scene";

export function HeaderControl({
  icon,
  label,
  onPress,
  expanded,
}: {
  icon: SymbolName;
  label: string;
  onPress: () => void;
  expanded?: boolean;
}) {
  const c = useColors();
  const sky = useSkyInk();
  return (
    <Touch
      accessibilityRole="button"
      tooltip
      accessibilityLabel={label}
      accessibilityState={{ expanded }}
      feedback
      onPress={onPress}
      style={styles.header}
    >
      <SymbolIcon name={icon} size={22} color={sky?.ink ?? c.fg} />
    </Touch>
  );
}

export function OptionButton({
  label,
  title,
  icon,
  active,
  onPress,
}: {
  label?: string;
  title: string;
  icon: SymbolName;
  active: boolean;
  onPress: () => void;
}) {
  const c = useColors();
  const color = active ? c.accent : c.fg;
  return (
    <Touch
      accessibilityRole="button"
      accessibilityLabel={label ?? title}
      accessibilityState={{ selected: active }}
      feedback
      onPress={onPress}
      hitSlop={{ top: 3, bottom: 3 }}
      style={[
        styles.option,
        {
          borderColor: active ? c.accent : "transparent",
          backgroundColor: active ? c.wash : c.track,
        },
      ]}
    >
      <SymbolIcon name={icon} size={16} color={color} />
      <Text
        numberOfLines={2}
        style={[typography.button, { flexShrink: 1, color }]}
      >
        {title}
      </Text>
    </Touch>
  );
}

export function ScheduleRow({
  icon,
  label,
  children,
  first = false,
}: {
  icon: SymbolName;
  label: string;
  children: React.ReactNode;
  first?: boolean;
}) {
  const c = useColors();
  return (
    <View
      style={[
        styles.schedule,
        { borderTopWidth: first ? 0 : 1, borderColor: c.divider },
      ]}
    >
      <View style={styles.label}>
        <SymbolIcon name={icon} size={18} color={c.muted} />
        <Text style={[typography.body, { fontSize: 14, color: c.fg }]}>
          {label}
        </Text>
      </View>
      {children}
    </View>
  );
}
const styles = StyleSheet.create({
  header: {
    height: layout.touchTarget,
    width: layout.touchTarget,
    borderRadius: layout.touchTarget / 2,
    // The icon, not its touch area, lines up with the page edge.
    marginEnd: -10,
    alignItems: "center",
    justifyContent: "center",
  },
  option: {
    flex: 1,
    minHeight: 38,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderWidth: 1,
    borderRadius: layout.controlRadius,
  },
  schedule: {
    paddingHorizontal: spacing.lg,
    paddingVertical: 3,
    minHeight: 50,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
    flexWrap: "wrap",
  },
  label: { flexDirection: "row", alignItems: "center", gap: spacing.md },
});
