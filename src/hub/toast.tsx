import React, { useContext, useEffect, useState } from "react";
import { AccessibilityInfo, Platform, StyleSheet, Text } from "react-native";
import Animated from "react-native-reanimated";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";
import { layout, shadow, spacing, typography } from "./design";
import { useKeyboardPadding } from "./keyboard-height";
import { observeKeyboard } from "./keyboard-viewport";
import { Touch, enter, leave, useQuietMotion } from "./motion";
import { useColors } from "./theme";
import { hideToast, useToastStore, type Toast } from "./toast-store";
import { run } from "./ui";

// Clears the tab bar and the floating add button, which stay usable under it.
const restingGap = 92;

/** Shows one acknowledgement at a time, above the tab bar or the keyboard. */
export function ToastHost() {
  const current = useToastStore((s) => s.current);
  const safeBottom = useContext(SafeAreaInsetsContext)?.bottom ?? 0;
  const [keyboardTop, setKeyboardTop] = useState<number | null>(null);
  const [height, setHeight] = useState(0);
  useEffect(() => observeKeyboard((area) => setKeyboardTop(area?.bottom ?? null)), []);
  const lifted = useKeyboardPadding({
    rest: safeBottom + restingGap,
    below: -spacing.md,
  });
  const covered = keyboardTop === null ? 0 : Math.max(0, height - keyboardTop);
  return (
    <Animated.View
      pointerEvents="box-none"
      onLayout={(e) => setHeight(e.nativeEvent.layout.height)}
      style={[
        StyleSheet.absoluteFill,
        styles.host,
        lifted ?? {
          paddingBottom: covered ? covered + spacing.md : safeBottom + restingGap,
        },
      ]}
    >
      {current && <ToastCard key={current.key} toast={current} />}
    </Animated.View>
  );
}

function ToastCard({ toast }: { toast: Toast }) {
  const c = useColors();
  const quiet = useQuietMotion();
  const { key, message, action } = toast;
  const undoable = !!action;
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let current = true;
    const base = undoable ? 7000 : 3500;
    const start = (ms: number) => {
      if (current) timer = setTimeout(() => hideToast(key), ms);
    };
    // Android lets people ask for more time to reach a message.
    if (Platform.OS === "android")
      AccessibilityInfo.getRecommendedTimeoutMillis(base).then(start, () => start(base));
    else start(base);
    if (Platform.OS === "ios") AccessibilityInfo.announceForAccessibility(message);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [key, message, undoable]);
  return (
    <Animated.View
      entering={quiet ? undefined : enter}
      exiting={quiet ? undefined : leave}
      style={[styles.card, { backgroundColor: c.fg }]}
    >
      <Text
        accessibilityLiveRegion="polite"
        role="status"
        style={[typography.body, styles.message, { color: c.bg }]}
      >
        {message}
      </Text>
      {action && (
        <Touch
          accessibilityRole="button"
          accessibilityLabel={action.label}
          onPress={() => {
            hideToast(key);
            run(action.onPress);
          }}
          style={styles.action}
        >
          <Text style={[typography.button, styles.actionText, { color: c.bg }]}>
            {action.label}
          </Text>
        </Touch>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  host: {
    justifyContent: "flex-end",
    alignItems: "center",
    paddingHorizontal: layout.gutter,
  },
  card: {
    maxWidth: 480,
    minHeight: 50,
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 16,
    paddingStart: spacing.lg,
    paddingEnd: spacing.xs,
    boxShadow: shadow.floating,
  },
  message: { flexShrink: 1, paddingVertical: spacing.md, paddingEnd: spacing.md },
  action: {
    minHeight: layout.touchTarget,
    minWidth: layout.touchTarget,
    justifyContent: "center",
    paddingHorizontal: spacing.md,
  },
  actionText: { textDecorationLine: "underline" },
});
