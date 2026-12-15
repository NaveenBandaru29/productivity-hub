import { ActionSheet, SheetField } from "../hub/action-sheet";
import { useEffect, useState } from "react";
import { AppState, Platform, Text, View } from "react-native";
import { formatTime } from "../hub/format-time";
import { WaterAction, WaterCard } from "./water-ui";
import { typography } from "../hub/design";
import { Picker } from "../hub/picker";
import { useTimeFormat } from "../hub/storage";
import { ToggleSwitch } from "../hub/toggle-switch";
import { Btn, Label, Row, run, Field, useColors } from "../hub/ui";
import { updateWaterPreferences } from "./actions";
import {
  enableWaterPermission,
  openWaterSettings,
  waterPermission,
} from "./alerts";
import { readVolume, type Preferences, type Unit } from "./hydration";

export function AmountForm({
  label,
  sheet = false,
  initial = "",
  submitLabel,
  unit,
  onSave,
  onClose,
}: {
  label: string;
  sheet?: boolean;
  initial?: string;
  submitLabel: string;
  unit: Unit;
  onSave: (ml: number) => Promise<void>;
  onClose: () => void;
}) {
  const [text, setText] = useState(initial);
  const [saving, setSaving] = useState(false);
  const ml = readVolume(text, unit);
  async function submit() {
    if (ml === null || saving) return;
    setSaving(true);
    try {
      await onSave(ml);
      onClose();
    } finally {
      setSaving(false);
    }
  }
  const input = {
    label: label + " (" + unit + ")",
    value: text,
    onChangeText: setText,
    keyboardType:
      unit === "mL" ? ("number-pad" as const) : ("decimal-pad" as const),
  };
  const form = (
    <View style={{ gap: 10 }}>
      {sheet ? (
        <SheetField
          {...input}
          onSubmitEditing={() => {
            if (ml !== null && !saving) run(submit);
          }}
        />
      ) : (
        <Field {...input} actionSpace={56} autoFocus />
      )}
      {!!text && ml === null && (
        <Label small>
          {unit === "mL" ? "Enter 1–99999 whole mL." : "Enter 0.001–99.999 L."}
        </Label>
      )}
      <Row>
        <Btn
          title={submitLabel}
          primary
          disabled={ml === null || saving}
          onPress={submit}
        />
        <Btn title="Cancel" quiet disabled={saving} onPress={onClose} />
      </Row>
    </View>
  );
  return sheet ? (
    <ActionSheet
      title="Custom amount"
      closeLabel="Close custom amount"
      busy={saving}
      onClose={onClose}
    >
      {form}
    </ActionSheet>
  ) : (
    form
  );
}

export function ReminderControls({ prefs }: { prefs: Preferences }) {
  const c = useColors();
  const [time, setTime] = useState("09:00");
  const [permission, setPermission] = useState("checking");
  const format = useTimeFormat();
  useEffect(() => {
    let current = true;
    const refresh = () => {
      void waterPermission()
        .then((p) => {
          if (current) setPermission(p);
        })
        .catch(() => {
          if (current) setPermission("unavailable");
        });
    };
    refresh();
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") refresh();
    });
    return () => {
      current = false;
      sub.remove();
    };
  }, []);
  async function toggle(alerts: boolean) {
    if (alerts) setPermission(await enableWaterPermission());
    await updateWaterPreferences((p) => ({ ...p, alerts }));
  }
  return (
    <WaterCard title="Hydration reminders">
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 12,
        }}
      >
        <Text
          style={[
            typography.body,
            { fontSize: 14, flexShrink: 1, color: c.fg },
          ]}
        >
          Daily notifications
        </Text>
        <ToggleSwitch
          label="Daily hydration notifications"
          value={prefs.alerts}
          onValueChange={(v) => run(() => toggle(v))}
        />
      </View>
      {prefs.alerts &&
        permission !== "granted" &&
        permission !== "checking" && (
          <>
            <Label small>
              {permission === "unavailable"
                ? "Notifications are unavailable on this device."
                : "Allow notifications to receive hydration reminders."}
            </Label>
            {permission !== "unavailable" && (
              <Btn
                title={
                  permission === "denied"
                    ? "Open settings"
                    : "Allow notifications"
                }
                quiet
                onPress={() =>
                  permission === "denied"
                    ? openWaterSettings()
                    : enableWaterPermission().then(setPermission)
                }
              />
            )}
          </>
        )}
      {(Platform.OS === "web" || !prefs.times.length) && (
        <Text style={[typography.caption, { color: c.muted }]}>
          {Platform.OS === "web"
            ? "Browser reminders run while the hub is open. "
            : ""}
          {!prefs.times.length &&
            "Choose a time for your first daily reminder."}
        </Text>
      )}
      {prefs.times.map((t) => (
        <View
          key={t}
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <Text style={[typography.numeric, { color: c.fg }]}>
            {formatTime(t, format)}
          </Text>
          <Btn
            title={"Remove reminder at " + formatTime(t, format)}
            icon="delete"
            quiet
            iconOnly
            onPress={() =>
              updateWaterPreferences((p) => ({
                ...p,
                times: p.times.filter((x) => x !== t),
              }))
            }
          />
        </View>
      ))}
      {prefs.times.length < 6 && (
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 4,
            justifyContent: "space-between",
          }}
        >
          <Picker compact mode="time" value={time} onChange={setTime} />
          <WaterAction
            title="Add time"
            icon="add"
            disabled={prefs.times.includes(time)}
            onPress={() =>
              run(() =>
                updateWaterPreferences((p) => ({
                  ...p,
                  times: [...new Set([...p.times, time])].sort().slice(0, 6),
                })),
              )
            }
          />
        </View>
      )}
    </WaterCard>
  );
}
