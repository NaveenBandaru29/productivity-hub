import React, {
  useLayoutEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { StyleSheet, View } from "react-native";

/**
 * A layer over the whole app, in the app's own view tree.
 *
 * A `Modal` on Android is a separate window, while React Native measures
 * every view from the app's tree, so a position measured on a screen and a
 * position inside a modal can disagree. Anything that flies from a spot on a
 * screen into an overlay, and back, is drawn here instead, where both share
 * one frame of reference.
 */

type Entry = { id: number; node: ReactNode };

let entries: Entry[] = [];
let hosts = 0;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
function snapshot() {
  return entries;
}
function hostCount() {
  return hosts;
}

let nextId = 1;

/** Draws what portals send it, above everything else. Mount once, last. */
export function OverlayHost() {
  const shown = useSyncExternalStore(subscribe, snapshot, snapshot);
  useLayoutEffect(() => {
    hosts += 1;
    emit();
    return () => {
      hosts -= 1;
      emit();
    };
  }, []);
  if (shown.length === 0) return null;
  return (
    <View pointerEvents="box-none" style={styles.host}>
      {shown.map((entry) => (
        <React.Fragment key={entry.id}>{entry.node}</React.Fragment>
      ))}
    </View>
  );
}

/** Whether an `OverlayHost` is mounted to draw portals. */
export function useOverlayHost() {
  return useSyncExternalStore(subscribe, hostCount, hostCount) > 0;
}

/** Sends its children to the `OverlayHost`, for as long as it is mounted. */
export function OverlayPortal({ children }: { children: ReactNode }) {
  const [own] = useState(() => nextId++);
  useLayoutEffect(() => {
    const at = entries.findIndex((entry) => entry.id === own);
    entries =
      at === -1
        ? [...entries, { id: own, node: children }]
        : entries.map((entry, i) =>
            i === at ? { id: own, node: children } : entry,
          );
    emit();
  });
  useLayoutEffect(() => {
    return () => {
      entries = entries.filter((entry) => entry.id !== own);
      emit();
    };
  }, [own]);
  return null;
}

const styles = StyleSheet.create({
  host: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 1000,
    elevation: 1000,
  },
});
