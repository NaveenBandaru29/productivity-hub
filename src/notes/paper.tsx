import { StyleSheet, Text, View } from "react-native";
import { Touch } from "../hub/motion";
import { Icon, type IconName } from "../hub/icons";
import { run, useColors } from "../hub/ui";
import { layout, typography } from "../hub/design";

export const paper = StyleSheet.create({
  heading: typography.display,
  title: typography.section,
  field: {
    backgroundColor: "transparent",
    borderWidth: 0,
    borderRadius: 4,
    paddingHorizontal: 2,
  },
  toolbar: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 2,
  },
  // Let the two clusters wrap independently at large accessibility sizes.
  spread: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
  },
  centered: { flexDirection: "row", alignItems: "center", gap: 8 },
});

export function PaperAction({
  label,
  icon,
  onPress,
  selected,
  showLabel = false,
  expanded,
}: {
  label: string;
  icon: IconName;
  onPress: () => unknown;
  selected?: boolean;
  showLabel?: boolean;
  expanded?: boolean;
}) {
  const c = useColors();
  const ink = selected ? c.accent : c.fg;
  return (
    <Touch
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected, expanded }}
      onPress={() => run(onPress)}
      style={{
        minWidth: 44,
        minHeight: 44,
        paddingHorizontal: showLabel ? 12 : 4,
        gap: 6,
        borderRadius: 12,
        backgroundColor: selected ? c.wash : "transparent",
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Icon name={icon} size={17} color={ink} filled={icon === "star" && selected} />
      {showLabel && (
        <Text style={[typography.bodyStrong, { color: ink, flexShrink: 1 }]}>
          {label}
        </Text>
      )}
    </Touch>
  );
}

export function Rule() {
  const c = useColors();
  return (
    <View
      style={{
        height: StyleSheet.hairlineWidth,
        backgroundColor: c.border,
      }}
    />
  );
}

export const paperRadius = layout.radius;
