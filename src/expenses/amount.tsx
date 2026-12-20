import { Text, type StyleProp, type TextStyle } from "react-native";
import { typography } from "../hub/design";
import { useColors } from "../hub/ui";
import { useMoney } from "./use-finance";

export type AmountTone = "plain" | "income" | "expense" | "auto" | "muted";

/** One amount, honouring Hide amounts. "auto" colours by sign. */
export function Amount({
  minor,
  tone = "plain",
  sign = false,
  style,
}: {
  minor: number;
  tone?: AmountTone;
  sign?: boolean;
  style?: StyleProp<TextStyle>;
}) {
  const c = useColors();
  const money = useMoney();
  const kind = tone === "auto" ? (minor < 0 ? "expense" : minor > 0 ? "income" : "plain") : tone;
  const color =
    kind === "income" ? c.success : kind === "expense" ? c.danger : kind === "muted" ? c.muted : c.fg;
  return (
    <Text
      style={[typography.bodyStrong, { color, fontVariant: ["tabular-nums"] }, style]}
    >
      {money(minor, { sign })}
    </Text>
  );
}
