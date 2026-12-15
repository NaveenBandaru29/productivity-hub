import { colors, noteTint, type Note } from "./model";
import { StyleSheet, Text, View } from "react-native";
import { StateIcon, Touch } from "../hub/motion";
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
  tool = false,
  showLabel = false,
  expanded,
}: {
  label: string;
  icon: IconName;
  onPress: () => unknown;
  selected?: boolean;
  tool?: boolean;
  showLabel?: boolean;
  expanded?: boolean;
}) {
  const c = useColors();
  const ink = selected ? (tool ? c.onAccent : c.accent) : c.fg;
  return (
    <Touch
      accessibilityRole="button"
      tooltip={!showLabel}
      accessibilityLabel={label}
      accessibilityState={{ selected, expanded }}
      onPress={() => run(onPress)}
      style={{
        minWidth: 44,
        minHeight: 44,
        paddingHorizontal: showLabel ? 12 : 4,
        gap: 6,
        borderRadius: 12,
        backgroundColor: selected && !tool ? c.wash : "transparent",
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <View
        style={
          tool
            ? {
                width: 36,
                height: 36,
                borderRadius: 12,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: selected ? c.accentFill : "transparent",
              }
            : undefined
        }
      >
        <Icon
          name={icon}
          size={tool ? 19 : 17}
          color={ink}
          filled={icon === "star" && selected}
        />
      </View>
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

export function PaperColors({
  value,
  onChange,
  disabled,
}: {
  value: Note["color"];
  onChange: (color: Note["color"]) => void;
  disabled?: boolean;
}) {
  const c = useColors();
  return (
    <View style={[paper.toolbar, { justifyContent: "space-between" }]}>
      {colors.map((color) => (
        <Touch
          key={color}
          feedback
          accessibilityRole="button"
          tooltip
          accessibilityLabel={color}
          disabled={disabled}
          accessibilityState={{ selected: value === color }}
          onPress={() => onChange(color)}
          style={{
            width: 44,
            height: 44,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <View
            style={{
              width: 36,
              height: 36,
              borderRadius: 18,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: noteTint(color, c.dark, c.surface),
              borderColor: value === color ? c.accent : c.border,
              borderWidth: value === color ? 2 : 1,
            }}
          >
            {color !== "Paper" || value === color ? (
              <StateIcon active={value === color}>
                <Icon name="check" size={16} color={c.fg} />
              </StateIcon>
            ) : (
              <Icon name="close" size={14} color={c.muted} />
            )}
          </View>
        </Touch>
      ))}
    </View>
  );
}
