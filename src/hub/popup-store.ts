import { create } from "zustand";
import type { ReactNode } from "react";
import type { IconName } from "./icons";

/**
 * One queue for every dialog in the product. Screens never render their own
 * confirmation UI; they ask this store for a popup and the single host paints
 * it. Keeping the store free of component imports also lets plain modules such
 * as backup and error reporting use it.
 */
export type PopupTone =
  | "default"
  | "info"
  | "success"
  | "warning"
  | "danger"
  | "error";

/** A short label/value pair that explains exactly what will change. */
export type PopupDetail = { label: string; value: string };

export type PopupRequest = {
  /** Stable key used to ignore the same request twice. */
  id?: string;
  tone?: PopupTone;
  icon?: IconName;
  title: string;
  description?: string;
  details?: PopupDetail[];
  content?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  hideCancel?: boolean;
  destructive?: boolean;
  dismissible?: boolean;
  onConfirm?: () => unknown | Promise<unknown>;
  onCancel?: () => unknown;
  /** Internal: resolves a Promise-based confirmation. */
  resolve?: (confirmed: boolean) => void;
  /** Internal: React key for the current sheet. */
  key?: string;
};

type PopupState = {
  current: PopupRequest | null;
  queue: PopupRequest[];
  busy: boolean;
  error: string | null;
  hosts: number;
  enqueue: (request: PopupRequest) => boolean;
  complete: (confirmed: boolean) => void;
  setBusy: (busy: boolean) => void;
  setError: (error: string | null) => void;
  mountHost: () => void;
  unmountHost: () => void;
};

let sequence = 0;

export const usePopupStore = create<PopupState>((set, get) => ({
  current: null,
  queue: [],
  busy: false,
  error: null,
  hosts: 0,
  enqueue: (request) => {
    const { current, queue } = get();
    if (
      request.id &&
      (current?.id === request.id ||
        queue.some((item) => item.id === request.id))
    )
      return false;
    const item: PopupRequest = {
      ...request,
      key: request.key ?? "popup-" + ++sequence,
    };
    if (current) set({ queue: [...queue, item] });
    else set({ current: item, busy: false, error: null });
    return true;
  },
  complete: (confirmed) => {
    const { current, queue } = get();
    if (!current) return;
    current.resolve?.(confirmed);
    const [next, ...rest] = queue;
    set({ current: next ?? null, queue: rest, busy: false, error: null });
  },
  setBusy: (busy) => set({ busy }),
  setError: (error) => set({ error }),
  mountHost: () => set((state) => ({ hosts: state.hosts + 1 })),
  unmountHost: () =>
    set((state) => ({
      hosts: Math.max(0, state.hosts - 1),
      current: state.hosts <= 1 ? null : state.current,
      queue: state.hosts <= 1 ? [] : state.queue,
      busy: false,
      error: null,
    })),
}));

export function hasPopupHost() {
  return usePopupStore.getState().hosts > 0;
}

/** Show a popup. Returns false when an identical request is already open. */
export function openPopup(request: PopupRequest) {
  return usePopupStore.getState().enqueue(request);
}

/** Ask a question and resolve true only after the confirm action succeeds. */
export function confirmPopup(request: PopupRequest): Promise<boolean> {
  return new Promise((resolve) => {
    const accepted = openPopup({ ...request, resolve });
    if (!accepted) resolve(false);
  });
}

/** A one-button success or information message. */
export function notifyPopup(
  request: Omit<PopupRequest, "resolve">,
) {
  return openPopup({
    tone: "success",
    confirmLabel: "Done",
    ...request,
    hideCancel: true,
  });
}
