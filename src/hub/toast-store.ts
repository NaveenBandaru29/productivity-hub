import { create } from "zustand";

/** A short acknowledgement. It never blocks the screen and never asks anything. */
export type Toast = {
  key: number;
  message: string;
  action?: { label: string; onPress: () => unknown };
};

export const useToastStore = create<{ current: Toast | null }>(() => ({
  current: null,
}));
let sequence = 0;

/** A new message replaces the one on screen, so a quick run of taps never queues up. */
export function showToast(message: string, action?: Toast["action"]) {
  useToastStore.setState({ current: { key: ++sequence, message, action } });
}
export function hideToast(key?: number) {
  useToastStore.setState((s) =>
    key === undefined || s.current?.key === key ? { current: null } : s,
  );
}
