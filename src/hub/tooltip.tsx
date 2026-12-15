import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  Platform,
  StyleSheet,
  Text,
  View,
  type PressableProps,
} from "react-native";
import Animated, { FadeIn, ReduceMotion } from "react-native-reanimated";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";
import { motion, shadow, typography } from "./design";
import { useColors } from "./theme";

type Anchor = React.RefObject<React.ComponentRef<typeof View> | null>;
type Tip = { anchor: Anchor; label: string; touch: boolean };
const TooltipContext = createContext<React.Dispatch<
  React.SetStateAction<Tip | null>
> | null>(null);
const fade = FadeIn.duration(motion.fast).reduceMotion(ReduceMotion.System);

// Each native window needs its own overlay. Keeping it outside scroll views
// avoids clipping and leaves the trigger's hit area and layout unchanged.
export function TooltipHost({ children }: { children: React.ReactNode }) {
  const [tip, setTip] = useState<Tip | null>(null);
  useEffect(() => {
    if (!tip) return;
    const hide = () => setTip(null);
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") hide();
    };
    const timer = tip.touch ? setTimeout(hide, 2000) : undefined;
    if (Platform.OS === "web") {
      document.addEventListener("keydown", escape);
      document.addEventListener("scroll", hide, true);
    }
    return () => {
      clearTimeout(timer);
      if (Platform.OS === "web") {
        document.removeEventListener("keydown", escape);
        document.removeEventListener("scroll", hide, true);
      }
    };
  }, [tip]);
  return (
    <TooltipContext.Provider value={setTip}>
      {children}
      {tip && <Bubble tip={tip} />}
    </TooltipContext.Provider>
  );
}

function Bubble({ tip }: { tip: Tip }) {
  const c = useColors();
  const insets = useContext(SafeAreaInsetsContext);
  const layer = useRef<React.ComponentRef<typeof View>>(null);
  const [box, setBox] = useState<{
    x: number;
    top: number;
    bottom: number;
    width: number;
    height: number;
  }>();
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    let current = true;
    layer.current?.measureInWindow((left, top, width, height) => {
      tip.anchor.current?.measureInWindow((x, y, w, h) => {
        if (current && w && h)
          setBox({
            x: x - left + w / 2,
            top: y - top,
            bottom: y - top + h,
            width,
            height,
          });
      });
    });
    return () => {
      current = false;
    };
  }, [tip]);
  const margin = 8;
  const minX = margin + (insets?.left ?? 0);
  const minY = margin + (insets?.top ?? 0);
  const maxWidth = (box?.width ?? 0) - minX - margin - (insets?.right ?? 0);
  const above = (box?.top ?? 0) - size.height - margin;
  return (
    <View
      ref={layer}
      collapsable={false}
      pointerEvents="none"
      aria-hidden
      style={[StyleSheet.absoluteFill, { zIndex: 1000 }]}
    >
      {box && (
        <Animated.View
          entering={fade}
          onLayout={(e) => setSize(e.nativeEvent.layout)}
          style={{
            position: "absolute",
            left: Math.max(
              minX,
              Math.min(box.x - size.width / 2, minX + maxWidth - size.width),
            ),
            top:
              above >= minY
                ? above
                : Math.max(
                    minY,
                    Math.min(
                      box.bottom + margin,
                      box.height - size.height - margin,
                    ),
                  ),
            opacity: size.width ? 1 : 0,
            maxWidth: Math.min(260, maxWidth),
            borderRadius: 10,
            paddingHorizontal: 12,
            paddingVertical: 7,
            backgroundColor: c.fg,
            boxShadow: shadow.control,
          }}
        >
          <Text
            style={[typography.label, { color: c.bg, textAlign: "center" }]}
            numberOfLines={3}
          >
            {tip.label}
          </Text>
        </Animated.View>
      )}
    </View>
  );
}

export function useTooltip(label: string, props: PressableProps) {
  const setTip = useContext(TooltipContext);
  const anchor = useRef<React.ComponentRef<typeof View>>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const hide = React.useCallback(() => {
    clearTimeout(timer.current);
    setTip?.((tip) => (tip?.anchor === anchor ? null : tip));
  }, [setTip]);
  useEffect(() => hide, [hide, label, props.disabled]);
  const show = (touch: boolean) => {
    clearTimeout(timer.current);
    if (setTip && !props.disabled) setTip({ anchor, label, touch });
  };
  const handlers = {
    onHoverIn(event) {
      clearTimeout(timer.current);
      timer.current = setTimeout(() => show(false), 450);
      props.onHoverIn?.(event);
    },
    onHoverOut(event) {
      hide();
      props.onHoverOut?.(event);
    },
    onFocus(event) {
      if (showsFocusRing(event as unknown as { target?: unknown })) show(false);
      props.onFocus?.(event);
    },
    onBlur(event) {
      hide();
      props.onBlur?.(event);
    },
    onPressIn(event) {
      hide();
      props.onPressIn?.(event);
    },
    onLongPress: props.onLongPress ?? (setTip ? () => show(true) : undefined),
  } satisfies PressableProps;
  return { ref: anchor, ...handlers };
}

/** A ring around a control is for keyboard travel, not for every tap. */
export function showsFocusRing(event: { target?: unknown }) {
  if (Platform.OS !== "web") return true;
  const element = event.target as HTMLElement | undefined;
  return Boolean(element?.matches?.(":focus-visible"));
}
