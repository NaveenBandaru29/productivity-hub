import { ActionSheet } from "./action-sheet";
import React, { useState } from "react";
import DateTimePicker from "@react-native-community/datetimepicker";
import { View, Platform } from "react-native";
import { PickerButton } from "./picker-button";
import { Btn, useColors } from "./ui";
import { formatDate } from "./format-date";
import { clockTime, formatTime } from "./format-time";
import { useTimeFormat } from "./storage";
import { dayKey, localDay } from "../reminders/model";
export function Picker({
  dateLabel,
  pill,
  compact,
  mode,
  value,
  onChange,
}: {
  dateLabel?: string;
  pill?: { title: string; selected: boolean };
  compact?: boolean;
  mode: "date" | "time";
  value: string;
  onChange: (v: string) => void;
}) {
  const [selection, setSelection] = useState<Date | null>(null);
  const c = useColors();
  const format = useTimeFormat();
  const date =
    mode === "date" ? localDay(value) : new Date("2000-01-01T" + value);
  const show = () => setSelection(date);
  const close = () => setSelection(null);
  function commit(selected: Date) {
    close();
    onChange(
      mode === "date"
        ? dayKey(selected)
        : clockTime(selected.getHours(), selected.getMinutes()),
    );
  }
  const picker = selection && (
    <DateTimePicker
      value={selection}
      mode={mode}
      themeVariant={c.dark ? "dark" : "light"}
      accentColor={c.accent}
      textColor={c.fg}
      display={Platform.OS === "ios" ? "spinner" : "default"}
      is24Hour={mode === "time" ? format === "24-hour" : undefined}
      locale={
        mode === "time" && Platform.OS === "ios"
          ? format === "24-hour"
            ? "en-GB"
            : "en-US"
          : undefined
      }
      onValueChange={(_, selected) => {
        if (Platform.OS === "ios") setSelection(selected);
        else commit(selected);
      }}
      onDismiss={close}
    />
  );
  return (
    <View style={compact ? { maxWidth: "100%" } : undefined}>
      {pill ? (
        <Btn pill {...pill} onPress={show} />
      ) : (
        <PickerButton
          compact={compact}
          hint={dateLabel ? dateLabel + ", " + formatDate(value) : undefined}
          title={
            mode === "date" ? formatDate(value) : formatTime(value, format)
          }
          onPress={show}
        />
      )}
      {Platform.OS === "ios"
        ? selection && (
            <ActionSheet
              title={
                mode === "date" ? (dateLabel ?? "Choose date") : "Choose time"
              }
              closeLabel="Cancel selection"
              onClose={close}
              drawing
            >
              {picker}
              <Btn primary title="Done" onPress={() => commit(selection)} />
            </ActionSheet>
          )
        : picker}
    </View>
  );
}
