import { randomUUID } from "expo-crypto";
import type { Row } from "../hub/backup";
import { mutateRows, useHub } from "../hub/storage";
import { run } from "../hub/ui";
import { selectTodo } from "../todo/model";
import { updatePomodoroAlerts } from "./alerts";
import {
  choosePhase,
  pauseTimer,
  plannedAlerts,
  resetTimer,
  selectPomodoro,
  sessionRow,
  settingsRow,
  settle,
  skipTimer,
  startTimer,
  timerRow,
  type Phase,
  type PomodoroSettings,
  type Timer,
} from "./model";

function taskTitles(rows: Row[]) {
  const titles = new Map(selectTodo(rows).tasks.map((t) => [t.id, t.value.title]));
  return (id: string) => titles.get(id) ?? null;
}

/**
 * Settles phases that already ended, applies `change` to the timer and
 * writes the timer and any finished focus rounds in one write.
 */
function updateTimer(change: (timer: Timer, settings: PomodoroSettings, now: number) => Timer = (t) => t) {
  return mutateRows((rows) => {
    const now = Date.now();
    const state = selectPomodoro(rows);
    const settled = settle(state.timer, state.settings, now, taskTitles(rows));
    const timer = change(settled.timer, state.settings, now);
    const stored = rows.some((r) => r.kind === "pomodoro.timer" && !r.deleted);
    const changed = !stored || JSON.stringify(timer) !== JSON.stringify(state.timer);
    return [
      ...settled.logged.map((s) => sessionRow(randomUUID(), s)),
      ...(changed ? [timerRow(timer)] : []),
    ];
  });
}

export const startPomodoro = () => updateTimer((t, _, now) => startTimer(t, now));
export const pausePomodoro = () => updateTimer((t, _, now) => pauseTimer(t, now));
export const resetPomodoro = () => updateTimer((t, s) => resetTimer(t, s));
export const skipPomodoro = () => updateTimer((t, s) => skipTimer(t, s));
export const choosePomodoroPhase = (phase: Phase) =>
  updateTimer((t, s) => (t.status === "idle" ? choosePhase(t, phase, s) : t));
export const focusOnTask = (task: string | null) => updateTimer((t) => ({ ...t, task }));

/** Saves settings. An idle timer takes the new length at once; a running one keeps its own. */
export function savePomodoroSettings(patch: Partial<PomodoroSettings>) {
  return mutateRows((rows) => {
    const state = selectPomodoro(rows);
    const settings = { ...state.settings, ...patch };
    const changes = [settingsRow(settings)];
    if (state.timer.status === "idle")
      changes.push(timerRow(resetTimer(state.timer, settings)));
    return changes;
  });
}

export function deletePomodoroSession(id: string) {
  return mutateRows((rows) =>
    rows.flatMap((r) =>
      r.kind === "pomodoro.session" && r.id === id && !r.deleted ? [{ ...r, deleted: true }] : [],
    ),
  );
}

export function clearPomodoroHistory() {
  return mutateRows((rows) =>
    rows.flatMap((r) => (r.kind === "pomodoro.session" && !r.deleted ? [{ ...r, deleted: true }] : [])),
  );
}

let timeout: ReturnType<typeof setTimeout> | undefined;
let queue = Promise.resolve();
/**
 * Finishes ended phases, keeps a timer for the next phase end while the app
 * runs, and schedules the phase-end alerts. Safe to call repeatedly.
 */
export function reconcilePomodoro() {
  const work = queue.then(async () => {
    if (!useHub.getState().rows.some((r) => r.kind.startsWith("pomodoro."))) {
      clearTimeout(timeout);
      await updatePomodoroAlerts([]);
      return;
    }
    const state = selectPomodoro(useHub.getState().rows);
    if (state.timer.status === "running" && (state.timer.endsAt ?? 0) <= Date.now())
      await updateTimer();
    const { timer, settings } = selectPomodoro(useHub.getState().rows);
    clearTimeout(timeout);
    if (timer.status === "running" && timer.endsAt !== null)
      timeout = setTimeout(
        () => run(reconcilePomodoro),
        Math.min(2147483647, Math.max(0, timer.endsAt - Date.now() + 50)),
      );
    await updatePomodoroAlerts(plannedAlerts(timer, settings, Date.now()));
  });
  queue = work.catch(() => {});
  return work;
}
