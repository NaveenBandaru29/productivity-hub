import { useEffect, useRef, useState } from "react";
import { Text, type StyleProp, type TextProps, type TextStyle } from "react-native";
import { motion } from "./design";
import { useQuietMotion } from "./motion";

/** Fast at first, then easing into the exact value. */
const settle = (t: number) => 1 - (1 - t) ** 3;

/**
 * The part of the final text that a shorter number has not reached yet. Drawn
 * invisibly in front, it keeps every digit in its own column while counting.
 */
export function hiddenLead(shown: string, final: string) {
  const missing = final.length - shown.length;
  if (missing <= 0) return "";
  // A currency symbol or minus sign travels with the number it belongs to.
  const sign = /^\D*/.exec(final)![0];
  const start = shown.startsWith(sign) ? sign.length : 0;
  return final.slice(start, start + missing);
}

/** The number to draw now: from 0 on arrival, then from old value to new. */
function useCount(value: number) {
  const quiet = useQuietMotion();
  const [shown, setShown] = useState(quiet ? value : 0);
  const at = useRef(shown);
  useEffect(() => {
    const from = at.current;
    if (from === value) return;
    const arrive = (next: number) => {
      at.current = next;
      setShown(next);
    };
    let started: number | null = null;
    let request = requestAnimationFrame(function step(now) {
      started ??= now;
      const time = quiet ? 1 : Math.max(0, (now - started) / motion.count);
      if (time >= 1) return arrive(value);
      arrive(Math.round(from + (value - from) * settle(time)));
      request = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(request);
  }, [quiet, value]);
  return quiet ? value : shown;
}

/**
 * A main figure that counts up when it first appears and moves on from there
 * when it changes. For the number a screen is about, not for dates, timers,
 * inputs or rows in a list. Screen readers only ever get the final value.
 */
export function CountText({
  value,
  format = String,
  unit,
  unitStyle,
  style,
  ...props
}: Omit<TextProps, "style" | "children"> & {
  value: number;
  /** Has to give a finished text for every whole number on the way. */
  format?: (value: number) => string;
  /** Smaller text after the number, which stays put while it counts. */
  unit?: string;
  unitStyle?: StyleProp<TextStyle>;
  style?: StyleProp<TextStyle>;
}) {
  const shown = useCount(value);
  const final = format(value);
  const text = format(shown);
  const lead = shown === value ? "" : hiddenLead(text, final);
  return (
    <Text
      accessibilityLabel={
        shown === value ? undefined : final + (unit ? " " + unit : "")
      }
      {...props}
      style={[style, { fontVariant: ["tabular-nums"] }]}
    >
      {lead !== "" && <Text style={{ color: "transparent" }}>{lead}</Text>}
      {text}
      {unit && <Text style={unitStyle}>{" " + unit}</Text>}
    </Text>
  );
}
