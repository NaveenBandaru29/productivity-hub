import React, { useCallback, useEffect, useState } from "react";
import { AppState, StyleSheet, Text, View } from "react-native";
import { layout, spacing, typography } from "./design";
import { readFlag, writeFlag } from "./device-flags";
import { Icon, type IconName } from "./icons";
import { Touch } from "./motion";
import { confirmPopup, usePopupStore } from "./popup-store";
import { useColors } from "./theme";

/**
 * One way to ask for everything the device guards: notifications, alarms, the
 * microphone, usage access and so on. A feature asks when the person turns it
 * on, says why, and nothing shows when access is already there.
 */
export type AccessStep = {
  id: string;
  icon: IconName;
  title: string;
  /** What stops working without it. */
  why: string;
  granted: () => Promise<boolean>;
  /** Shows the system's question, or opens the setting that holds the switch. */
  allow: () => Promise<unknown>;
  /**
   * For access that helps but is not required. The device flag remembers that
   * it was offered, so turning it down once is final.
   */
  once?: string;
};

export type AccessRequest = {
  title: string;
  icon: IconName;
  steps: AccessStep[];
  /** Shown under the steps, such as what the access is not used for. */
  note?: string;
  /** Show every step even when nothing is missing, to review the settings. */
  review?: boolean;
};

async function missingFrom(steps: AccessStep[]) {
  const granted = await Promise.all(steps.map((step) => step.granted()));
  return steps.filter((_, index) => !granted[index]);
}

/** Asks for whatever is missing. True when all the required access is there. */
export async function askAccess({
  title,
  icon,
  steps,
  note,
  review = false,
}: AccessRequest): Promise<boolean> {
  const required = steps.filter((step) => !step.once);
  const missing = await missingFrom(steps);
  const offered = await Promise.all(
    missing.map(async (step) => !!step.once && !!(await readFlag(step.once))),
  );
  if (!review && offered.every(Boolean)) return true;

  await Promise.all(
    missing.map((step) => step.once && writeFlag(step.once, "1")),
  );
  const [only] = missing;
  if (!review && missing.length === 1)
    await confirmPopup({
      id: "access/" + title,
      tone: "info",
      icon: only.icon,
      title,
      description: only.title + ": " + only.why + (note ? "\n\n" + note : ""),
      confirmLabel: "Allow",
      cancelLabel: "Not now",
      onConfirm: only.allow,
    });
  else
    await confirmPopup({
      id: "access/" + title,
      tone: "info",
      icon,
      title,
      content: <AccessSteps steps={steps} note={note} />,
      confirmLabel: "Done",
      hideCancel: true,
    });
  return !(await missingFrom(required)).length;
}

/** Each step with its switch as it stands, kept current on the way back from Settings. */
function AccessSteps({ steps, note }: { steps: AccessStep[]; note?: string }) {
  const c = useColors();
  const [missing, setMissing] = useState<AccessStep[] | null>(null);
  const check = useCallback(async () => {
    setMissing(await missingFrom(steps));
  }, [steps]);
  const attempt = useCallback(async (work: () => Promise<unknown>) => {
    const { setError } = usePopupStore.getState();
    try {
      setError(null);
      await work();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);
  useEffect(() => {
    void attempt(check);
    const app = AppState.addEventListener("change", (state) => {
      if (state === "active") void attempt(check);
    });
    return () => app.remove();
  }, [attempt, check]);

  return (
    <>
      {steps.map((step) => {
        const on = !!missing && !missing.includes(step);
        const state = !missing ? "Checking" : on ? "On" : "Allow";
        return (
          <Touch
            key={step.id}
            accessibilityRole="button"
            accessibilityLabel={step.title + ", " + state}
            accessibilityHint={step.why}
            disabled={!missing}
            feedback
            onPress={() =>
              void attempt(async () => {
                await step.allow();
                await check();
              })
            }
            style={[
              styles.step,
              { backgroundColor: c.bg, borderColor: c.border },
            ]}
          >
            <Icon name={step.icon} size={20} color={c.accent} />
            <View style={styles.copy}>
              <Text style={[typography.bodyStrong, { color: c.fg }]}>
                {step.title}
              </Text>
              <Text style={[typography.caption, { color: c.muted }]}>
                {step.why}
              </Text>
            </View>
            {on ? (
              <Icon name="check" size={20} color={c.success} />
            ) : (
              <Text style={[typography.label, { color: c.accent }]}>
                {missing ? "Allow" : ""}
              </Text>
            )}
          </Touch>
        );
      })}
      {!!note && (
        <Text style={[typography.caption, { color: c.muted }]}>{note}</Text>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  step: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    minHeight: layout.touchTarget,
    padding: spacing.md,
    borderRadius: layout.controlRadius,
    borderWidth: StyleSheet.hairlineWidth,
  },
  copy: { flex: 1, minWidth: 0, gap: 2 },
});
