import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ComponentRef,
} from "react";
import { Platform, type View } from "react-native";
import { observeKeyboard } from "../hub/keyboard-viewport";
import { editorViewport, type VisibleArea } from "../hub/keyboard-geometry";

// Measure the unpadded frame, so Android adjustResize and mobile browser
// viewport resizing are never charged a second keyboard height.
export function useEditorViewport(safeTop: number) {
  const frame = useRef<ComponentRef<typeof View>>(null);
  const viewport = useRef<VisibleArea | null>(null);
  const [size, setSize] = useState({ bottom: 0, compact: false, short: false });
  const measure = useCallback(() => {
    const area = viewport.current;
    frame.current?.measureInWindow((_x, y, _w, h) => {
      if (!h || viewport.current !== area) return;
      const { bottom, compact, short } = editorViewport(
        y,
        h,
        area,
        Platform.OS === "ios",
        Platform.OS === "android" ? safeTop : 0,
      );
      setSize((last) =>
        last.bottom === bottom &&
        last.compact === compact &&
        last.short === short
          ? last
          : { bottom, compact, short },
      );
    });
  }, [safeTop]);
  useEffect(
    () =>
      observeKeyboard((area) => {
        viewport.current = area;
        measure();
      }),
    [measure],
  );
  return { frame, measure, ...size };
}
