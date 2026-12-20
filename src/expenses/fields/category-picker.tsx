import { StyleSheet, Text, View } from "react-native";
import { spacing, typography } from "../../hub/design";
import { Btn, useColors } from "../../hub/ui";
import { findCategory, type Finance } from "../ledger";

/**
 * Top-level categories as chips; choosing one that has subcategories shows
 * them underneath. Hidden categories stay out unless already chosen.
 */
export function CategoryPicker({
  f,
  type,
  value,
  onChange,
}: {
  f: Finance;
  type: "expense" | "income";
  value: string | undefined;
  onChange: (id: string) => void;
}) {
  const c = useColors();
  const chosen = findCategory(f, value);
  const parentId = chosen?.parent ?? chosen?.id;
  const usable = (id: string, hidden: boolean) => !hidden || id === value;
  const top = f.categories.filter(
    (cat) => cat.type === type && !cat.parent && usable(cat.id, cat.hidden),
  );
  const subs = f.categories.filter(
    (cat) => cat.parent === parentId && usable(cat.id, cat.hidden),
  );
  return (
    <View style={{ gap: spacing.sm }}>
      <Text style={[typography.label, { color: c.muted }]}>Category</Text>
      <View accessibilityRole="radiogroup" accessibilityLabel="Category" style={styles.wrap}>
        {top.map((cat) => (
          <Btn
            key={cat.id}
            pill
            title={cat.name}
            selected={cat.id === parentId}
            onPress={() => onChange(cat.id)}
          />
        ))}
      </View>
      {subs.length > 0 && (
        <View
          accessibilityRole="radiogroup"
          accessibilityLabel="Subcategory"
          style={[styles.wrap, { paddingStart: spacing.md, borderStartWidth: 2, borderColor: c.border }]}
        >
          {subs.map((cat) => (
            <Btn
              key={cat.id}
              pill
              title={cat.name}
              selected={cat.id === value}
              onPress={() => onChange(cat.id === value ? parentId! : cat.id)}
            />
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
});
