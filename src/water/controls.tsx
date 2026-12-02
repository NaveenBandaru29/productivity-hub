import { useEffect, useState } from "react";
import { AppState, Platform, View } from "react-native";
import { formatTime } from "../hub/format-time";
import { Picker } from "../hub/picker";
import { useTimeFormat } from "../hub/storage";
import { ToggleSwitch } from "../hub/toggle-switch";
import { Btn, Label, Panel, Row, run, Field } from "../hub/ui";
import { updateWaterPreferences } from "./actions";
import {
  enableWaterPermission,
  openWaterSettings,
  waterPermission,
} from "./alerts";
import { readVolume, type Preferences, type Unit } from "./hydration";

export function AmountForm({
  label,
  initial = "",
  submitLabel,
  unit,
  onSave,
  onClose,
}: {
  label: string;
  initial?: string;
  submitLabel: string;
  unit: Unit;
  onSave: (ml: number) => Promise<void>;
  onClose: () => void;
}) {
  const [text, setText] = useState(initial);
  const [saving, setSaving] = useState(false);
  const ml = readVolume(text, unit);
  return (
    <View style={{ gap: 10 }}>
      <Field
        label={label + " (" + unit + ")"}
        value={text}
        onChangeText={setText}
        actionSpace={56}
        keyboardType={unit === "mL" ? "number-pad" : "decimal-pad"}
        autoFocus
      />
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
          onPress={async () => {
            if (ml === null || saving) return;
            setSaving(true);
            try {
              await onSave(ml);
              onClose();
            } finally {
              setSaving(false);
            }
          }}
        />
        <Btn title="Cancel" quiet disabled={saving} onPress={onClose} />
      </Row>
    </View>
  );
}

export function ReminderControls({ prefs }: { prefs: Preferences }) {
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
    <Panel title="Hydration reminders">
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 12,
        }}
      >
        <Label bold>Daily notifications</Label>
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
      {Platform.OS === "web" && (
        <Label small>Browser reminders run while the hub is open.</Label>
      )}
      {!prefs.times.length && (
        <Label small>Choose a time for your first daily reminder.</Label>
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
          <Label bold>{formatTime(t, format)}</Label>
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
        <Row>
          <Picker mode="time" value={time} onChange={setTime} />
          <Btn
            title="Add time"
            icon="plus"
            disabled={prefs.times.includes(time)}
            onPress={() =>
              updateWaterPreferences((p) => ({
                ...p,
                times: [...new Set([...p.times, time])].sort().slice(0, 6),
              }))
            }
          />
        </Row>
      )}
    </Panel>
  );
}
