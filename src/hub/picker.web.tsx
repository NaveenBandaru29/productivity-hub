import { ActionSheet } from "./action-sheet";
import React, { useRef, useState } from "react";
import { PickerButton } from "./picker-button";
import { Btn, useColors } from "./ui";
import { fonts } from "./design";
import { formatDate } from "./format-date";
import { clockTime } from "./format-time";
import { useTimeFormat } from "./storage";

// Browser time inputs follow the browser locale, so use explicit time fields.
function TimePicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const c = useColors();
  const twelve = useTimeFormat() === "12-hour";
  const [hours, minutes] = value.split(":").map(Number);
  const period = hours >= 12 ? 12 : 0;
  const style = {
    colorScheme: c.dark ? "dark" : "light",
    backgroundColor: c.surface,
    color: c.fg,
    border: "1px solid " + c.border,
    borderRadius: 12,
    minHeight: 44,
    padding: "0 8px",
    fontFamily: fonts.medium,
    fontSize: 15,
    flex: 1,
  };
  return (
    <div
      role="group"
      aria-label="Reminder time"
      style={{
        display: "flex",
        alignItems: "center",
        gap: 8,
        fontFamily: fonts.medium,
        color: c.fg,
        maxWidth: 320,
        flexWrap: "wrap",
      }}
    >
      <select
        style={style}
        aria-label="Hour"
        value={twelve ? hours % 12 || 12 : hours}
        onChange={(e) => {
          const hour = Number(e.target.value);
          onChange(clockTime(twelve ? (hour % 12) + period : hour, minutes));
        }}
      >
        {Array.from({ length: twelve ? 12 : 24 }, (_, i) => {
          const hour = twelve ? i + 1 : i;
          return (
            <option key={hour} value={hour}>
              {twelve ? hour : String(hour).padStart(2, "0")}
            </option>
          );
        })}
      </select>
      <span aria-hidden="true" style={{ color: c.fg }}>
        :
      </span>
      <select
        style={style}
        aria-label="Minute"
        value={minutes}
        onChange={(e) => onChange(clockTime(hours, Number(e.target.value)))}
      >
        {Array.from({ length: 60 }, (_, minute) => (
          <option key={minute} value={minute}>
            {String(minute).padStart(2, "0")}
          </option>
        ))}
      </select>
      {twelve && (
        <select
          style={style}
          aria-label="AM or PM"
          value={period}
          onChange={(e) =>
            onChange(clockTime((hours % 12) + Number(e.target.value), minutes))
          }
        >
          <option value={0}>AM</option>
          <option value={12}>PM</option>
        </select>
      )}
    </div>
  );
}
export function Picker({
  dateLabel = "Reminder date",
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
  const c = useColors();
  const input = useRef<HTMLInputElement>(null);
  const [fallback, setFallback] = useState(false);
  if (mode === "time" && !compact)
    return <TimePicker value={value} onChange={onChange} />;
  if (mode === "time")
    return (
      <div style={{ maxWidth: "100%", width: 210 }}>
        <TimePicker value={value} onChange={onChange} />
      </div>
    );
  const useButton = !fallback;
  const control = (
    <input
      ref={input}
      tabIndex={useButton ? -1 : undefined}
      aria-hidden={useButton}
      aria-label={dateLabel}
      type="date"
      value={value}
      onChange={(e) => {
        if (e.target.validity.valid && e.target.value) {
          onChange(e.target.value);
          setFallback(false);
        }
      }}
      style={{
        colorScheme: c.dark ? "dark" : "light",
        background: c.surface,
        color: c.fg,
        border: "1px solid " + c.border,
        borderRadius: 12,
        padding: "12px 14px",
        minHeight: 44,
        font: "inherit",
        maxWidth: "100%",
        boxSizing: "border-box",
        ...(useButton && {
          position: "absolute",
          inset: 0,
          width: "100%",
          opacity: 0,
          pointerEvents: "none",
        }),
      }}
    />
  );
  const show = () => {
    try {
      const anchor = input.current;
      if (anchor?.showPicker) {
        // Leave room for the browser calendar when the date chip is at the right edge.
        const left = anchor.parentElement?.getBoundingClientRect().left ?? 0;
        const shift = Math.min(0, Math.max(0, window.innerWidth - 280) - left);
        anchor.style.left = shift + "px";
        // Chromium anchors showPicker to the last measured position.
        anchor.getBoundingClientRect();
        anchor.showPicker();
        return;
      }
    } catch {
      // Embedded browsers can restrict showPicker; expose the native input.
    }
    setFallback(true);
  };
  return (
    <div style={{ position: "relative", maxWidth: "100%" }}>
      {pill ? (
        <Btn pill {...pill} onPress={show} />
      ) : (
        <PickerButton
          compact={compact}
          title={formatDate(value)}
          hint={dateLabel + ", " + formatDate(value)}
          onPress={show}
        />
      )}
      {fallback ? (
        <ActionSheet
          title={dateLabel}
          closeLabel="Close date picker"
          onClose={() => setFallback(false)}
        >
          {control}
        </ActionSheet>
      ) : (
        control
      )}
    </div>
  );
}
