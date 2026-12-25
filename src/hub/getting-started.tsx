import { router, type Href } from "expo-router";
import React, { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import type { Row } from "./backup";
import { layout, spacing, typography, type Hue } from "./design";
import { readFlag, writeFlag } from "./device-flags";
import { Touch } from "./motion";
import { useHub } from "./storage";
import { SymbolIcon, type SymbolName } from "./symbols";
import { Btn, HueTile, run, useColors } from "./ui";

const flag = "home.getting-started";

type Step = {
  title: string;
  detail: string;
  icon: SymbolName;
  hue: Hue;
  to: Href;
  done: (rows: Row[]) => boolean;
};
const has = (kind: Row["kind"]) => (rows: Row[]) =>
  rows.some((r) => r.kind === kind && !r.deleted);
const steps: Step[] = [
  {
    title: "Add your first reminder",
    detail: "Pick a time and get an alert, even offline",
    icon: "bell",
    hue: "blue",
    to: "/edit",
    done: has("reminders.series"),
  },
  {
    title: "Set a daily water goal",
    detail: "Then log a glass with one tap",
    icon: "water",
    hue: "sky",
    to: "/water",
    done: has("water.goal"),
  },
  {
    title: "Write a note",
    detail: "It saves as you type",
    icon: "note",
    hue: "rose",
    to: "/note",
    done: has("notes.note"),
  },
];

/**
 * Whether Home should open with first steps. Only a hub that starts empty gets
 * them, and they go for good once finished or dismissed.
 */
export function useGettingStarted() {
  const rows = useHub((s) => s.rows);
  const [state, setState] = useState<"unknown" | "open" | "done">("unknown");
  const finished = steps.every((s) => s.done(rows));
  useEffect(() => {
    let current = true;
    readFlag(flag)
      .then((saved) => {
        if (!current) return;
        const used = useHub
          .getState()
          .rows.some((r) => !r.deleted && r.kind !== "hub.setting");
        const next = saved === "open" || (!saved && !used) ? "open" : "done";
        setState(next);
        if (saved !== next) void writeFlag(flag, next).catch(() => {});
      })
      .catch(() => {});
    return () => {
      current = false;
    };
  }, []);
  function dismiss() {
    setState("done");
    run(() => writeFlag(flag, "done"));
  }
  return { open: state === "open" && !finished, dismiss };
}

export function GettingStarted({ onDismiss }: { onDismiss: () => void }) {
  const c = useColors();
  const rows = useHub((s) => s.rows);
  const done = steps.filter((s) => s.done(rows)).length;
  return (
    <View
      style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}
    >
      <View style={styles.heading}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text
            accessibilityRole="header"
            style={[typography.section, { color: c.fg }]}
          >
            Welcome to your hub
          </Text>
          <Text style={[typography.caption, { color: c.muted }]}>
            {done
              ? done + " of " + steps.length + " done"
              : "Start with any of these. Everything stays on this device."}
          </Text>
        </View>
        <Btn title="Skip" hint="Skip first steps" quiet onPress={onDismiss} />
      </View>
      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel="First steps"
        accessibilityValue={{ min: 0, max: steps.length, now: done }}
        style={[styles.track, { backgroundColor: c.track }]}
      >
        <View
          style={{
            width: `${(done / steps.length) * 100}%`,
            height: "100%",
            borderRadius: 3,
            backgroundColor: c.accent,
          }}
        />
      </View>
      {steps.map((step) => {
        const complete = step.done(rows);
        return (
          <Touch
            key={step.title}
            accessibilityRole="button"
            accessibilityLabel={step.title + (complete ? ", done" : "")}
            disabled={complete}
            onPress={() => router.push(step.to)}
            style={styles.step}
          >
            <HueTile icon={complete ? "check" : step.icon} hue={complete ? "green" : step.hue} size={40} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[typography.bodyStrong, { color: c.fg }]}>
                {step.title}
              </Text>
              <Text style={[typography.caption, { color: c.muted }]}>
                {complete ? "Done" : step.detail}
              </Text>
            </View>
            {!complete && <SymbolIcon name="next" size={20} color={c.muted} />}
          </Touch>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: layout.radius,
    padding: layout.cardPadding,
    gap: spacing.sm,
  },
  heading: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm },
  track: { height: 6, borderRadius: 3, overflow: "hidden", marginBottom: spacing.xs },
  step: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    minHeight: 60,
    paddingVertical: spacing.xs,
  },
});
