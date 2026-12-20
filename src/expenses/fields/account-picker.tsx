import { StyleSheet, Text, View } from "react-native";
import { spacing, typography } from "../../hub/design";
import { Btn, useColors } from "../../hub/ui";
import type { Finance } from "../ledger";

/** Visible accounts as chips. A hidden or archived account shows only while chosen. */
export function AccountPicker({
  f,
  label,
  value,
  onChange,
  exclude,
}: {
  f: Finance;
  label: string;
  value: string | undefined;
  onChange: (id: string) => void;
  exclude?: string;
}) {
  const c = useColors();
  const options = f.accounts.filter(
    (a) => a.id !== exclude && (a.id === value || (!a.hidden && !a.archived)),
  );
  return (
    <View style={{ gap: spacing.sm }}>
      <Text style={[typography.label, { color: c.muted }]}>{label}</Text>
      <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.wrap}>
        {options.map((a) => (
          <Btn
            key={a.id}
            pill
            title={a.name}
            hint={label + ": " + a.name}
            selected={a.id === value}
            onPress={() => onChange(a.id)}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
});
