import { View } from "react-native";
import { SymbolIcon } from "../hub/symbols";
import { StateIcon, Touch } from "../hub/motion";
import { run, useColors } from "../hub/ui";

/** The completion control: an empty ring that fills and settles on completion. */
export function TaskCheck({
  checked,
  compact = false,
  label,
  onPress,
}: {
  checked: boolean;
  compact?: boolean;
  label: string;
  onPress: () => unknown;
}) {
  const c = useColors();
  return (
    <Touch
      feedback
      accessibilityRole="checkbox"
      tooltip={checked ? "Mark incomplete" : "Mark complete"}
      accessibilityLabel={label}
      accessibilityState={{ checked }}
      onPress={() => run(onPress)}
      style={{
        width: 44,
        minHeight: 56,
        justifyContent: "center",
        alignItems: "center",
      }}
    >
      <View
        style={[
          {
            width: compact ? 20 : 23,
            height: compact ? 20 : 23,
            borderRadius: 12,
            borderWidth: compact ? 2 : 1.5,
            borderColor: checked ? c.selected : c.outline,
            backgroundColor: checked ? c.selected : c.surface,
            alignItems: "center",
            justifyContent: "center",
          },
        ]}
      >
        <StateIcon active={checked}>
          <SymbolIcon
            name="check"
            size={compact ? 14 : 17}
            color={c.onSelected}
          />
        </StateIcon>
      </View>
    </Touch>
  );
}
