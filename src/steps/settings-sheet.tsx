import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { ActionSheet, SheetField } from "../hub/action-sheet";
import { layout, spacing, typography } from "../hub/design";
import { showToast } from "../hub/toast-store";
import { ToggleSwitch } from "../hub/toggle-switch";
import { Btn, Label, Row, run, useColors } from "../hub/ui";
import { saveStepGoal } from "./actions";
import { formatSteps, parseGoal } from "./model";
import { askToCountSteps } from "./access";
import { startCounting, stopCounting, useStepStatus } from "./tracking";

export function StepSettings({
  goal,
  onClose,
}: {
  goal: number;
  onClose: () => void;
}) {
  const c = useColors();
  const status = useStepStatus((s) => s.status);
  const [text, setText] = useState(String(goal));
  const [saving, setSaving] = useState(false);
  const [switching, setSwitching] = useState(false);
  const next = parseGoal(text);
  const counting = status === "on" || status === "error";
  async function save() {
    if (next === null || saving) return;
    setSaving(true);
    try {
      await saveStepGoal(next);
      showToast("Daily goal set to " + formatSteps(next) + " steps");
      onClose();
    } finally {
      setSaving(false);
    }
  }
  async function toggle(on: boolean) {
    if (switching) return;
    setSwitching(true);
    try {
      if (!on) await stopCounting();
      else if (await askToCountSteps()) await startCounting();
    } finally {
      setSwitching(false);
    }
  }
  return (
    <ActionSheet
      title="Step settings"
      closeLabel="Close step settings"
      busy={saving}
      form={text}
      onClose={onClose}
    >
      <SheetField
        label="Daily goal (steps)"
        value={text}
        onChangeText={setText}
        keyboardType="number-pad"
        maxLength={7}
        onSubmitEditing={() => run(save)}
      />
      {next === null && (
        <Label small>Enter a whole number from 100 to 100,000.</Label>
      )}
      <Row>
        <Btn
          title="Save goal"
          primary
          disabled={next === null || saving}
          onPress={save}
        />
      </Row>
      {(counting || status === "off") && (
        <View style={styles.row}>
          <View style={styles.copy}>
            <Text style={[typography.bodyStrong, { color: c.fg }]}>
              Count my steps
            </Text>
            <Label small>Turning this off keeps your history.</Label>
          </View>
          <ToggleSwitch
            label="Count my steps"
            value={counting}
            onValueChange={(on) => run(() => toggle(on))}
          />
        </View>
      )}
    </ActionSheet>
  );
}
const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
    minHeight: layout.touchTarget,
  },
  copy: { flex: 1, minWidth: 0 },
});
