import React, { createContext, useCallback, useContext, useEffect, useImperativeHandle, useRef, useState } from "react";
import { Platform, ScrollView, View, type ScrollViewProps } from "react-native";
import { useQuietMotion } from "./motion";
import { fieldScrollDelta, type VisibleArea } from "./keyboard-geometry";
import { observeKeyboard } from "./keyboard-viewport";

type Measurable = Pick<React.ComponentRef<typeof View>, "measureInWindow">;
type Anchor = React.RefObject<Measurable | null>;
const FocusField = createContext<(anchor: Anchor, actionSpace: number | null) => void>(() => {});
export function useKeyboardField<T extends Measurable>(actionSpace = 0) {
  const ref = useRef<T>(null);
  const focus = useContext(FocusField);
  return { ref, reveal: () => focus(ref, actionSpace), blur: () => focus(ref, null) };
}

// A writing surface owns its keyboard inset and should keep the last
// edited line in view on dismissal, including with a hardware keyboard.
export function KeyboardScroll({ ref, children, writing = false, ...props }: ScrollViewProps & { writing?: boolean; ref?: React.Ref<React.ComponentRef<typeof ScrollView>> }) {
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const frame = useRef<React.ComponentRef<typeof View>>(null);
  const field = useRef<{ anchor: Anchor; actionSpace: number } | null>(null);
  const viewport = useRef<VisibleArea | null>(null);
  const offset = useRef(0);
  const origin = useRef<number | null>(null);
  const manual = useRef(false);
  const revision = useRef(0);
  const [overlap, setOverlap] = useState(0);
  const quiet = useQuietMotion();
  useImperativeHandle(ref, () => scroll.current!, []);

  const reveal = useCallback(() => {
    const request = ++revision.current;
    const area = viewport.current ?? (writing ? {top: 0, bottom: Infinity} : null);
    const target = field.current;
    if (!area || (!target && origin.current === null) || !frame.current) return;
    frame.current?.measureInWindow((_x, y, _w, height) => {
      if (request !== revision.current || !height) return;
      const visible = { top: Math.max(y, area.top), bottom: Math.min(y + height, area.bottom) };
      // iOS animates its native scroll insets. Android resize and web browsers
      // may already have shortened the page, so add only the remaining overlap.
      if (!writing && Platform.OS !== "ios") setOverlap(Math.max(0, y + height - visible.bottom));
      if (!target || manual.current) return;
      target.anchor.current?.measureInWindow((_fx, top, _fw, h) => {
        if (request !== revision.current || !h || visible.bottom <= visible.top) return;
        const delta = fieldScrollDelta(visible, top, h, target.actionSpace);
        if (Math.abs(delta) >= 1) {
          scroll.current?.scrollTo({ y: Math.max(0, offset.current + delta), animated: !quiet });
        }
      });
    });
  }, [quiet, writing]);

  useEffect(() => {
    const invalidate = () => { ++revision.current; };
    const stop = observeKeyboard(area => {
      const wasOpen = viewport.current !== null;
      viewport.current = area;
      if (area) {
        if (!wasOpen && field.current && origin.current === null) origin.current = offset.current;
        reveal();
      } else if (wasOpen) {
        ++revision.current;
        setOverlap(0);
        const y = origin.current;
        if (!writing && !manual.current && y !== null && Math.abs(offset.current - y) >= 1) {
          scroll.current?.scrollTo({ y, animated: !quiet });
        }
        origin.current = null;
        manual.current = false;
      }
    });
    return () => { invalidate(); stop(); };
  }, [quiet, reveal, writing]);

  const focus = useCallback((anchor: Anchor, actionSpace: number | null) => {
    if (actionSpace === null) {
      if (field.current?.anchor === anchor) {
        field.current = null;
        if (!viewport.current) origin.current = null;
        ++revision.current;
      }
      return;
    }
    if (!viewport.current || origin.current === null) origin.current = offset.current;
    manual.current = false;
    field.current = { anchor, actionSpace };
    reveal();
  }, [reveal]);

  const userScrolled = useCallback(() => {
    if (viewport.current || writing) {
      manual.current = true;
      origin.current = null;
      ++revision.current;
    }
  }, [writing]);

  useEffect(() => {
    if (Platform.OS !== "web") return;
    const element = frame.current as unknown;
    if (!(element instanceof HTMLElement)) return;
    element.addEventListener("wheel", userScrolled, { passive: true });
    return () => element.removeEventListener("wheel", userScrolled);
  }, [userScrolled]);

  return (
    <FocusField.Provider value={focus}>
      <View ref={frame} collapsable={false} style={{ flex: 1 }} onLayout={reveal} onTouchMove={userScrolled}>
        <ScrollView {...props} ref={scroll}
          style={[props.style, overlap > 0 && { marginBottom: overlap }]}
          automaticallyAdjustKeyboardInsets={!writing && Platform.OS === "ios"}
          keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "none"}
          keyboardShouldPersistTaps="handled"
          scrollEventThrottle={16}
          onScroll={e => { offset.current = e.nativeEvent.contentOffset.y; }}
          onScrollBeginDrag={userScrolled}
          onContentSizeChange={writing ? reveal : props.onContentSizeChange}
          onLayout={reveal}>
          {children}
        </ScrollView>
      </View>
    </FocusField.Provider>
  );
}
