import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ComponentRef,
} from "react";
import { Platform, type View } from "react-native";
import { createStore, useStore, type StoreApi } from "zustand";
import { observeKeyboard } from "../hub/keyboard-viewport";
import { editorViewport, type VisibleArea } from "../hub/keyboard-geometry";

export type ToolbarRoom = { compact: boolean; short: boolean };

/** Re-renders only the toolbar when its room changes. */
export function useToolbarRoom(room: StoreApi<ToolbarRoom>) {
  return useStore(room);
}

// Measure the unpadded frame, so Android adjustResize and mobile browser
// viewport resizing are never charged a second keyboard height.
export function useEditorViewport(safeTop: number) {
  const frame = useRef<ComponentRef<typeof View>>(null);
  const viewport = useRef<VisibleArea | null>(null);
  const [bottom, setBottom] = useState(0);
  // Kept out of the editor's own state. Android holds a bar that is following
  // the keyboard still while React redraws, so redrawing a whole note as the
  // keyboard rises would leave the toolbar behind it.
  const [room] = useState(() =>
    createStore<ToolbarRoom>(() => ({ compact: false, short: false })),
  );
  const measure = useCallback(() => {
    const area = viewport.current;
    frame.current?.measureInWindow((_x, y, _w, h) => {
      if (!h || viewport.current !== area) return;
      const next = editorViewport(
        y,
        h,
        area,
        Platform.OS !== "web",
        Platform.OS === "android" ? safeTop : 0,
      );
      setBottom(next.bottom);
      const last = room.getState();
      if (last.compact !== next.compact || last.short !== next.short)
        room.setState({ compact: next.compact, short: next.short });
    });
  }, [room, safeTop]);
  useEffect(
    () =>
      observeKeyboard((area) => {
        viewport.current = area;
        measure();
      }),
    [measure],
  );
  return { frame, measure, bottom, room };
}
