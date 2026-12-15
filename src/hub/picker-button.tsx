import { Text, View } from "react-native";
import { layout, spacing, typography } from "./design";
import { SymbolIcon } from "./symbols";
import { StateIcon, Touch } from "./motion";
import { Btn, useColors } from "./ui";

export function PickerButton({
  title,
  hint,
  onPress,
  compact,
  expanded,
}: {
  title: string;
  hint?: string;
  onPress: () => void;
  compact?: boolean;
  expanded?: boolean;
}) {
  const c = useColors();
  if (!compact) return <Btn title={title} hint={hint} onPress={onPress} />;
  return (
    <Touch
      accessibilityRole="button"
      accessibilityLabel={hint ?? title}
      accessibilityState={{ expanded }}
      onPress={onPress}
      style={{
        minHeight: layout.touchTarget,
        maxWidth: "100%",
        justifyContent: "center",
      }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: spacing.xs,
          paddingHorizontal: spacing.lg,
          paddingVertical: spacing.sm,
          borderRadius: 24,
          backgroundColor: c.wash,
          borderWidth: 1,
          borderColor: c.border,
        }}
      >
        {expanded !== undefined && (
          <StateIcon active={expanded} rotate>
            <SymbolIcon name="down" size={16} color={c.fg} />
          </StateIcon>
        )}
        <Text
          style={[
            expanded === undefined ? typography.numeric : typography.label,
            { color: c.fg, flexShrink: 1 },
          ]}
        >
          {title}
        </Text>
      </View>
    </Touch>
  );
}
