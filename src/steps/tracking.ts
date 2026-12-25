import { useEffect } from "react";
import { AppState } from "react-native";
import { create } from "zustand";
import { askPermission } from "../hub/ask-permission";
import { readFlag, writeFlag } from "../hub/device-flags";
import { mutateRows, useHub } from "../hub/storage";
import { mergeReading, readFrom } from "./model";
import { stepCounter } from "./native";

const flag = "steps.counting";

export type StepStatus =
  | "loading"
  /** Not Android, or no Play services. */
  | "unsupported"
  /** Play services is too old to count. */
  | "update"
  | "off"
  /** Turned on here, but Android's permission is missing. */
  | "denied"
  | "on"
  /** Turned on, but the last reading failed. */
  | "error";

export const useStepStatus = create<{
  status: StepStatus;
  /** False when Android may no longer show its question. It can still be asked. */
  canAsk: boolean;
}>(() => ({ status: "loading", canAsk: true }));
const set = (status: StepStatus, canAsk = true) => {
  const now = useStepStatus.getState();
  if (now.status !== status || now.canAsk !== canAsk)
    useStepStatus.setState({ status, canAsk });
};

async function sync() {
  try {
    if (!stepCounter) return set("unsupported");
    const available = await stepCounter.availability();
    if (available !== "ready")
      return set(available === "update" ? "update" : "unsupported");
    if ((await readFlag(flag)) !== "1") return set("off");
    const permission = await stepCounter.getPermission();
    if (!permission.granted) return set("denied", permission.canAskAgain);
    // Android drops the subscription with the permission, so renew it each
    // time. While one exists this does nothing.
    await stepCounter.subscribe();
    const now = new Date();
    const hours = await stepCounter.read(+readFrom(now), +now);
    await mutateRows((rows) => mergeReading(rows, hours));
    set("on");
  } catch {
    set("error");
  }
}

let work: Promise<unknown> = Promise.resolve();
let waiting: Promise<void> | null = null;
function queued<T>(task: () => Promise<T>) {
  const next = work.then(task);
  work = next.catch(() => {});
  return next;
}
/** Copies new totals into the hub. Calls made before it starts share one run. */
export function syncSteps() {
  waiting ??= queued(() => {
    waiting = null;
    return sync();
  });
  return waiting;
}

/** Asks for Android's permission and starts counting. */
export function startCounting() {
  return queued(async () => {
    const counter = stepCounter;
    if (!counter) return;
    // Remembered first, so allowing it later in Android's settings is enough.
    await writeFlag(flag, "1");
    await askPermission(() => counter.requestPermission());
    await sync();
  });
}

/** Saves what was counted so far, then stops. History stays. */
export function stopCounting() {
  return queued(async () => {
    await sync();
    await stepCounter?.unsubscribe();
    await writeFlag(flag, "0");
    set("off");
  });
}

/** Keeps totals current whenever the hub is opened. Mounted once, in the root layout. */
export function useStepSync() {
  const ready = useHub((s) => s.ready);
  useEffect(() => {
    if (!ready) return;
    void syncSteps();
    const app = AppState.addEventListener("change", (state) => {
      if (state === "active") void syncSteps();
    });
    return () => app.remove();
  }, [ready]);
}
