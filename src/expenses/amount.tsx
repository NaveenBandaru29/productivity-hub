import { Text, type StyleProp, type TextStyle } from "react-native";
import { CountText } from "../hub/count-text";
import { typography } from "../hub/design";
import { useColors } from "../hub/ui";
import { useMoney } from "./use-finance";

export type AmountTone = "plain" | "income" | "expense" | "auto" | "muted";

/** One amount, honouring Hide amounts. "auto" colours by sign. */
export function Amount({
  minor,
  tone = "plain",
  sign = false,
  count = false,
  style,
}: {
  minor: number;
  tone?: AmountTone;
  sign?: boolean;
  /** For the main figure of a page: count to it instead of just showing it. */
  count?: boolean;
  style?: StyleProp<TextStyle>;
}) {
  const c = useColors();
  const money = useMoney();
  const kind = tone === "auto" ? (minor < 0 ? "expense" : minor > 0 ? "income" : "plain") : tone;
  const color =
    kind === "income" ? c.success : kind === "expense" ? c.danger : kind === "muted" ? c.muted : c.fg;
  const look = [typography.bodyStrong, { color, fontVariant: ["tabular-nums" as const] }, style];
  if (count)
    return (
      <CountText value={minor} format={(at) => money(at, { sign })} style={look} />
    );
  return (
    <Text style={look}>
      {money(minor, { sign })}
    </Text>
  );
}
