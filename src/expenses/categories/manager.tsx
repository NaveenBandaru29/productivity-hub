import { errorFeedback } from "../../hub/haptics";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { ActionSheet, SheetField } from "../../hub/action-sheet";
import { spacing, typography } from "../../hub/design";
import { Touch } from "../../hub/motion";
import { ToggleSwitch } from "../../hub/toggle-switch";
import { Btn, Label, Page, Panel, useColors } from "../../hub/ui";
import { Choices } from "../../wellbeing/ui";
import { hideCategory, newCategoryId, saveCategory } from "../actions";
import { IconGrid, Swatches } from "../accounts/editor";
import { parentProblem } from "../changes";
import { ColorTile } from "../icons";
import { financeColors, type Category, type Finance } from "../ledger";
import { closeFinanceRoute } from "../navigation";
import { useFinance } from "../use-finance";

type Kind = "expense" | "income";
const kinds = [
  { value: "expense", label: "Expense" },
  { value: "income", label: "Income" },
] as const;

function CategoryEditor({
  f,
  category,
  close,
}: {
  f: Finance;
  category: Category;
  close: () => void;
}) {
  const c = useColors();
  const isNew = !f.categories.some((x) => x.id === category.id);
  const [draft, setDraft] = useState<Category>(category);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const update = (patch: Partial<Category>) => setDraft((d) => ({ ...d, ...patch }));
  const parents = f.categories.filter(
    (x) => x.type === draft.type && !x.parent && x.id !== draft.id,
  );
  const problem = !draft.name.trim() ? "Enter a name." : parentProblem(f, draft, draft.parent);
  async function save() {
    if (problem || busy) return;
    setBusy(true);
    try {
      await saveCategory(draft);
      close();
    } catch (e) {
      errorFeedback();
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <ActionSheet
      title={isNew ? (draft.parent ? "New subcategory" : "New category") : "Edit category"}
      busy={busy}
      form={draft}
      actions={
        <>
          {(problem && draft.name) || error ? (
            <Text accessibilityLiveRegion="polite" style={[typography.caption, { color: c.danger }]}>
              {error ?? problem}
            </Text>
          ) : null}
          <Btn title="Save category" icon="check" primary loading={busy} disabled={!!problem} onPress={save} />
        </>
      }
      closeLabel="Close category editor"
      onClose={close}
    >
      <SheetField
        label="Category name"
        value={draft.name}
        onChangeText={(name) => update({ name })}
        maxLength={30}
        placeholder="For example, Groceries"
      />
      <Label bold>Inside</Label>
      <View accessibilityRole="radiogroup" accessibilityLabel="Parent category" style={styles.wrap}>
        <Btn pill title="Top level" selected={!draft.parent} onPress={() => update({ parent: undefined })} />
        {parents.map((p) => (
          <Btn
            key={p.id}
            pill
            title={p.name}
            selected={draft.parent === p.id}
            disabled={parentProblem(f, draft, p.id) !== null}
            onPress={() => update({ parent: p.id })}
          />
        ))}
      </View>
      <Label bold>Colour</Label>
      <Swatches label="Category colour" value={draft.color} onChange={(color) => update({ color })} />
      <Label bold>Icon</Label>
      <IconGrid value={draft.icon} color={draft.color} onChange={(icon) => update({ icon })} />
      <View style={styles.toggle}>
        <Text style={[typography.body, { color: c.fg, flex: 1 }]}>Hide from pickers</Text>
        <ToggleSwitch label="Hide from pickers" value={draft.hidden} onValueChange={(hidden) => update({ hidden })} />
      </View>
    </ActionSheet>
  );
}

function CategoryLine({
  category,
  sub,
  count,
  onPress,
}: {
  category: Category;
  sub?: boolean;
  count: number;
  onPress: () => void;
}) {
  const c = useColors();
  return (
    <Touch
      accessibilityRole="button"
      accessibilityLabel={"Edit " + category.name + (category.hidden ? ", hidden" : "")}
      onPress={onPress}
      style={[styles.line, sub && { paddingStart: spacing.xxxl }]}
    >
      <ColorTile icon={category.icon} color={category.color} size={sub ? 30 : 36} />
      <View style={{ flex: 1 }}>
        <Text style={[sub ? typography.body : typography.bodyStrong, { color: category.hidden ? c.muted : c.fg }]}>
          {category.name}
        </Text>
        <Text style={[typography.caption, { color: c.muted }]}>
          {[count === 1 ? "1 transaction" : count + " transactions", category.hidden && "Hidden"]
            .filter(Boolean)
            .join(" · ")}
        </Text>
      </View>
    </Touch>
  );
}

export function CategoryManager() {
  const f = useFinance();
  const c = useColors();
  const [kind, setKind] = useState<Kind>("expense");
  const [editing, setEditing] = useState<Category | null>(null);
  const counts = new Map<string, number>();
  for (const e of f.entries)
    if (e.value.category) counts.set(e.value.category, (counts.get(e.value.category) ?? 0) + 1);
  const top = f.categories.filter((x) => x.type === kind && !x.parent);
  const blank = (parent?: string): Category => ({
    id: newCategoryId(),
    name: "",
    type: kind,
    parent,
    icon: "other",
    color: parent ? (f.categories.find((x) => x.id === parent)?.color ?? financeColors[0]) : financeColors[top.length % financeColors.length],
    order: f.categories.filter((x) => x.type === kind).length,
    hidden: false,
  });
  return (
    <Page compact narrow title="Categories" eyebrow="Finance" onBack={closeFinanceRoute}>
      <Choices options={kinds} value={kind} onChange={setKind} label="Category type" sliding />
      <Text style={[typography.caption, { color: c.muted }]}>
        Hiding a category keeps its transactions and labels; it only leaves the pickers. Subcategory spending counts toward its parent in Overview.
      </Text>
      {top.map((parent) => {
        const children = f.categories.filter((x) => x.parent === parent.id);
        return (
          <Panel key={parent.id}>
            <View style={styles.parent}>
              <CategoryLine category={parent} count={counts.get(parent.id) ?? 0} onPress={() => setEditing(parent)} />
              <Btn title={"Add subcategory to " + parent.name} icon="plus" iconOnly quiet onPress={() => setEditing(blank(parent.id))} />
              <Btn
                title={(parent.hidden ? "Show " : "Hide ") + parent.name}
                icon={parent.hidden ? "eye" : "eyeOff"}
                iconOnly
                quiet
                onPress={() => hideCategory(parent.id, !parent.hidden)}
              />
            </View>
            {children.map((child) => (
              <CategoryLine key={child.id} sub category={child} count={counts.get(child.id) ?? 0} onPress={() => setEditing(child)} />
            ))}
          </Panel>
        );
      })}
      <Btn title={kind === "expense" ? "Add expense category" : "Add income category"} icon="plus" primary onPress={() => setEditing(blank())} />
      {editing && <CategoryEditor key={editing.id} f={f} category={editing} close={() => setEditing(null)} />}
    </Page>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  toggle: { flexDirection: "row", alignItems: "center", gap: spacing.md, minHeight: 44 },
  parent: { flexDirection: "row", alignItems: "center", marginEnd: -spacing.sm },
  line: { flex: 1, flexDirection: "row", alignItems: "center", gap: spacing.md, minHeight: 48 },
});
