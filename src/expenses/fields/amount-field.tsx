import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { ActionSheet } from "../../hub/action-sheet";
import { spacing, typography } from "../../hub/design";
import { Touch } from "../../hub/motion";
import { Btn, Field, useColors } from "../../hub/ui";
import { evaluate, isExpression } from "../calculator";
import { amountInput, currencySymbol, formatMoney } from "../money";

const keys = [
  ["7", "8", "9", "÷"],
  ["4", "5", "6", "×"],
  ["1", "2", "3", "−"],
  [".", "0", "⌫", "+"],
  ["(", ")", "C", "="],
] as const;
const keyNames: Record<string, string> = {
  "÷": "Divide",
  "×": "Multiply",
  "−": "Minus",
  "+": "Plus",
  "⌫": "Delete last character",
  C: "Clear",
  "=": "Calculate",
  ".": "Decimal point",
  "(": "Open bracket",
  ")": "Close bracket",
};

/** Calculator keypad in the shared bottom sheet. "=" replaces the sum with its result. */
function Keypad({
  value,
  currency,
  onChange,
  close,
}: {
  value: string;
  currency: string;
  onChange: (text: string) => void;
  close: () => void;
}) {
  const c = useColors();
  const result = value ? evaluate(value, currency) : null;
  function press(key: string) {
    if (key === "C") onChange("");
    else if (key === "⌫") onChange(value.slice(0, -1));
    else if (key === "=") {
      if (result?.ok) {
        onChange(amountInput(result.minor, currency));
        close();
      }
    } else onChange(value + key);
  }
  return (
    <ActionSheet title="Calculator" closeLabel="Close calculator" onClose={close}>
      <Text
        accessibilityLiveRegion="polite"
        style={[typography.metric, { color: c.fg, textAlign: "right" }]}
        numberOfLines={2}
      >
        {value || "0"}
      </Text>
      <Text style={[typography.caption, { color: result && !result.ok ? c.danger : c.muted, textAlign: "right" }]}>
        {result ? (result.ok ? "= " + formatMoney(result.minor, { currency, grouping: "international" }) : result.error) : " "}
      </Text>
      <View style={{ gap: spacing.sm }}>
        {keys.map((row) => (
          <View key={row.join("")} style={styles.keyRow}>
            {row.map((key) => (
              <Touch
                key={key}
                accessibilityRole="button"
                accessibilityLabel={keyNames[key] ?? key}
                feedback
                onPress={() => press(key)}
                style={[
                  styles.key,
                  {
                    backgroundColor: key === "=" ? c.accentFill : /\d/.test(key) ? c.wash : c.track,
                  },
                ]}
              >
                <Text style={[typography.subheading, { color: key === "=" ? c.onAccent : c.fg }]}>{key}</Text>
              </Touch>
            ))}
          </View>
        ))}
      </View>
    </ActionSheet>
  );
}

/**
 * Amount text that may be a sum such as "120+35.5". The parent evaluates it
 * with `evaluate`; this field shows the live result or the problem.
 */
export function AmountField({
  label,
  value,
  onChange,
  currency,
  showError,
  autoFocus,
}: {
  label: string;
  value: string;
  onChange: (text: string) => void;
  currency: string;
  showError: boolean;
  autoFocus?: boolean;
}) {
  const c = useColors();
  const [keypad, setKeypad] = useState(false);
  const result = value.trim() ? evaluate(value, currency) : null;
  return (
    <View style={{ gap: spacing.xs }}>
      <View style={styles.line}>
        <View style={{ flex: 1 }}>
          <Field
            label={label + " (" + currencySymbol(currency) + ")"}
            value={value}
            onChangeText={onChange}
            keyboardType="decimal-pad"
            placeholder="0"
            autoFocus={autoFocus}
            style={styles.amount}
          />
        </View>
        <View style={{ paddingTop: 34 }}>
          <Btn title="Open calculator" icon="calculator" iconOnly onPress={() => setKeypad(true)} />
        </View>
      </View>
      {result?.ok && (isExpression(value) || amountInput(result.minor, currency) !== value.replace(/[,\s]/g, "").replace(/^0+(?=\d)/, "").replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, "")) && (
        <Text style={[typography.caption, { color: c.muted }]}>
          = {formatMoney(result.minor, { currency, grouping: "international" })}
        </Text>
      )}
      {result && !result.ok && showError && (
        <Text accessibilityLiveRegion="polite" style={[typography.caption, { color: c.danger }]}>
          {result.error}
        </Text>
      )}
      {keypad && (
        <Keypad value={value} currency={currency} onChange={onChange} close={() => setKeypad(false)} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // The amount is what the entry is about, so it is the largest thing on the form.
  amount: { ...typography.metric, minHeight: 64, fontVariant: ["tabular-nums"] },
  line: { flexDirection: "row", gap: spacing.sm, alignItems: "flex-start" },
  keyRow: { flexDirection: "row", gap: spacing.sm },
  key: {
    flex: 1,
    minHeight: 52,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
});
