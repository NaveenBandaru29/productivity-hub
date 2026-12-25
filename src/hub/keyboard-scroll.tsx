import React, { createContext, useCallback, useContext, useEffect, useImperativeHandle, useRef, useState } from "react";
import { Platform, ScrollView, View, type ScrollViewProps } from "react-native";
import Animated, { useAnimatedRef, useScrollOffset, type SharedValue } from "react-native-reanimated";
import { useQuietMotion } from "./motion";
import { fieldScrollDelta, type VisibleArea } from "./keyboard-geometry";
import { areaInWindow, observeKeyboard } from "./keyboard-viewport";
import { useKeyboardPadding } from "./keyboard-height";

export type Measurable = Pick<React.ComponentRef<typeof View>, "measureInWindow">;
type Anchor = React.RefObject<Measurable | null>;
export type FocusHandler = (anchor: Anchor, actionSpace: number | null) => void;
export const FocusField = createContext<FocusHandler>(() => {});
export function useKeyboardField<T extends Measurable>(actionSpace = 0) {
  const ref = useRef<T>(null);
  const focus = useContext(FocusField);
  return { ref, reveal: () => focus(ref, actionSpace), blur: () => focus(ref, null) };
}

export function useKeyboardOpen() {
  const [open, setOpen] = useState(false);
  useEffect(() => observeKeyboard((area) => setOpen(area !== null)), []);
  return open;
}

/**
 * Ends its content above the keyboard, so a bar under the scroller, such as an
 * editor's Save, is never covered. On Android it follows the keyboard's own
 * animation, elsewhere it measures the overlap. `children` is told whether the
 * space under the bar is already taken care of. `rest` is that space on Android
 * while the keyboard is closed.
 */
export function KeyboardLift({ rest, children }: { rest: number; children: (open: boolean) => React.ReactNode }) {
  const padding = useKeyboardPadding({ rest });
  const frame = useRef<React.ComponentRef<typeof View>>(null);
  const area = useRef<VisibleArea | null>(null);
  const [overlap, setOverlap] = useState(0);
  const measure = useCallback(() => {
    if (!area.current) {
      setOverlap(0);
      return;
    }
    frame.current?.measureInWindow((_x, y, _w, height) => {
      if (area.current && height) setOverlap(Math.max(0, y + height - area.current.bottom));
    });
  }, []);
  useEffect(
    () =>
      observeKeyboard((next) => {
        area.current = areaInWindow(next);
        measure();
      }),
    [measure],
  );
  return (
    <View ref={frame} collapsable={false} style={{ flex: 1 }} onLayout={measure}>
      <Animated.View style={[{ flex: 1 }, padding ?? { paddingBottom: overlap }]}>
        {children(!!padding || overlap > 0)}
      </Animated.View>
    </View>
  );
}

// A writing surface owns its keyboard inset and should keep the last
// edited line in view on dismissal, including with a hardware keyboard.
export function KeyboardScroll({ ref, children, writing = false, lifted = false, travel, ...props }: ScrollViewProps & { writing?: boolean; lifted?: boolean; /** Follows the scroll position on the UI thread, for scenery that moves with the page. */ travel?: SharedValue<number>; ref?: React.Ref<React.ComponentRef<typeof ScrollView>> }) {
  const scroll = useAnimatedRef<React.ComponentRef<typeof Animated.ScrollView>>();
  useScrollOffset(travel ? scroll : null, travel);
  const frame = useRef<React.ComponentRef<typeof View>>(null);
  const field = useRef<{ anchor: Anchor; actionSpace: number } | null>(null);
  const viewport = useRef<VisibleArea | null>(null);
  const offset = useRef(0);
  const origin = useRef<number | null>(null);
  const manual = useRef(false);
  const revision = useRef(0);
  const [overlap, setOverlap] = useState(0);
  const quiet = useQuietMotion();
  useImperativeHandle(ref, () => scroll.current! as unknown as React.ComponentRef<typeof ScrollView>, [scroll]);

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
      if (!writing && !lifted && Platform.OS !== "ios") setOverlap(Math.max(0, y + height - visible.bottom));
      if (!target || manual.current) return;
      target.anchor.current?.measureInWindow((_fx, top, _fw, h) => {
        if (request !== revision.current || !h || visible.bottom <= visible.top) return;
        const delta = fieldScrollDelta(visible, top, h, target.actionSpace);
        if (Math.abs(delta) >= 1) {
          // A browser scrolls to a focused field by itself before it reports the
          // new offset, so read where the page really is.
          const node = Platform.OS === "web" ? (scroll.current?.getScrollableNode() as { scrollTop: number } | undefined) : undefined;
          const from = node?.scrollTop ?? offset.current;
          scroll.current?.scrollTo({ y: Math.max(0, from + delta), animated: !quiet });
        }
      });
    });
  }, [lifted, quiet, scroll, writing]);

  useEffect(() => {
    const invalidate = () => { ++revision.current; };
    const stop = observeKeyboard(reported => {
      const area = areaInWindow(reported);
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
  }, [quiet, reveal, scroll, writing]);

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
        <Animated.ScrollView {...props} ref={scroll}
          style={[props.style, overlap > 0 && { marginBottom: overlap }]}
          automaticallyAdjustKeyboardInsets={!writing && !lifted && Platform.OS === "ios"}
          keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "none"}
          keyboardShouldPersistTaps="handled"
          scrollEventThrottle={16}
          onScroll={e => { offset.current = e.nativeEvent.contentOffset.y; }}
          onScrollBeginDrag={userScrolled}
          onContentSizeChange={writing ? reveal : props.onContentSizeChange}
          onLayout={reveal}>
          {children}
        </Animated.ScrollView>
      </View>
    </FocusField.Provider>
  );
}
