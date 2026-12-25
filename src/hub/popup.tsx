import { TooltipHost } from "./tooltip";
import React, { useEffect, useRef } from "react";
import {
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { layout, shadow, spacing, typography } from "./design";
import { mixColor } from "./accent";
import { Icon } from "./icons";
import Animated from "react-native-reanimated";
import { useOverlayMotion } from "./overlay-motion";
import { Touch } from "./motion";
import { errorFeedback, removeFeedback, successFeedback, warningFeedback } from "./haptics";
import { Btn, useColors } from "./ui";
import {
  confirmPopup,
  notifyPopup,
  openPopup,
  usePopupStore,
  type PopupTone,
} from "./popup-store";
import type { IconName } from "./icons";

const defaultIcons: Record<PopupTone, IconName> = {
  default: "info",
  info: "info",
  success: "check",
  warning: "warning",
  danger: "delete",
  error: "alert",
};

/**
 * The single popup surface. It behaves like a platform sheet on a phone and a
 * centred dialog on a tablet or in a wide window. The body scrolls, the actions
 * never scroll away, and a failed async action is reported inside the popup
 * instead of stacking a second alert on top.
 */
export function PopupHost({ animate = true }: { animate?: boolean }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const sheet = width < 640;
  const current = usePopupStore((state) => state.current);
  const busy = usePopupStore((state) => state.busy);
  const error = usePopupStore((state) => state.error);
  const complete = usePopupStore((state) => state.complete);
  const setBusy = usePopupStore((state) => state.setBusy);
  const setError = usePopupStore((state) => state.setError);
  const mountHost = usePopupStore((state) => state.mountHost);
  const unmountHost = usePopupStore((state) => state.unmountHost);
  const overlay = useOverlayMotion(current, sheet, animate);
  const running = useRef(false);

  useEffect(() => {
    mountHost();
    return unmountHost;
  }, [mountHost, unmountHost]);

  useEffect(() => {
    if (!current) return;
    // Android keeps the keyboard over the footer, so close it before the sheet
    // paints. The popup itself never needs the keyboard.
    Keyboard.dismiss();
    if (current.tone === "error") errorFeedback();
    else if (current.tone === "success") successFeedback();
    else if (current.tone === "warning" || current.tone === "danger" || current.destructive)
      warningFeedback();
  }, [current]);

  if (!current) return null;

  const tone: PopupTone =
    current.tone ?? (current.destructive ? "danger" : "default");
  const destructive = current.destructive ?? tone === "danger";
  const toneColor =
    tone === "danger" || tone === "error"
      ? c.danger
      : tone === "warning"
        ? c.warning
        : tone === "success"
          ? c.success
          : c.accent;
  const ground = c.dark ? c.elevated : c.surface;
  const badge = mixColor(ground, toneColor, c.dark ? 0.24 : 0.12);
  const icon = current.icon ?? defaultIcons[tone];
  const dismissible = current.dismissible !== false;
  const details = (current.details ?? []).filter((item) => item.value);

  function settle(confirmed: boolean) {
    overlay.close(() => complete(confirmed));
  }

  function cancel() {
    if (busy || running.current || overlay.closing.current) return;
    if (!dismissible) return;
    void current?.onCancel?.();
    settle(false);
  }

  async function confirm() {
    if (busy || running.current || overlay.closing.current) return;
    setError(null);
    if (current?.onConfirm) {
      running.current = true;
      setBusy(true);
      try {
        await current.onConfirm();
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
        errorFeedback();
        running.current = false;
        setBusy(false);
        return;
      }
      running.current = false;
      setBusy(false);
    }
    if (destructive) removeFeedback();
    settle(true);
  }

  return (
    <Modal
      transparent
      visible
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={cancel}
    >
      <TooltipHost>
        <KeyboardAvoidingView
          enabled={Platform.OS === "ios"}
          behavior="padding"
          style={styles.frame}
        >
          <View
            style={[
              styles.frame,
              {
                justifyContent: sheet ? "flex-end" : "center",
                paddingTop: insets.top + spacing.md,
                paddingBottom: sheet ? 0 : insets.bottom + spacing.lg,
                paddingHorizontal: sheet ? 0 : spacing.lg,
              },
            ]}
          >
            <Animated.View
              pointerEvents="none"
              style={[
                StyleSheet.absoluteFill,
                overlay.backdrop,
                {
                  backgroundColor: c.dark
                    ? "rgba(3, 6, 4, 0.74)"
                    : "rgba(14, 20, 16, 0.42)",
                },
              ]}
            />
            {dismissible && (
              <Pressable
                accessible={false}
                importantForAccessibility="no"
                style={StyleSheet.absoluteFill}
                onPress={cancel}
              />
            )}
            <Animated.View
              accessibilityViewIsModal
              role="alertdialog"
              onLayout={overlay.onLayout}
              style={[
                styles.sheet,
                sheet ? styles.sheetPhone : styles.sheetWide,
                {
                  backgroundColor: ground,
                  borderColor: c.border,
                },
                overlay.panel,
              ]}
            >
              {sheet && (
                <View style={styles.grabberWrap}>
                  <View style={[styles.grabber, { backgroundColor: c.outline }]} />
                </View>
              )}
              {dismissible && (
                <Touch
                  accessibilityRole="button"
                  tooltip
                  accessibilityLabel="Close dialog"
                  disabled={busy}
                  onPress={cancel}
                  style={[
                    styles.close,
                    {
                      top: sheet ? spacing.sm : spacing.sm + 2,
                      backgroundColor: c.bg,
                      borderColor: c.border,
                    },
                  ]}
                >
                  <Icon name="close" size={17} color={c.muted} />
                </Touch>
              )}

              <ScrollView
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
                contentContainerStyle={[
                  styles.body,
                  !sheet && { paddingTop: spacing.xxl },
                ]}
              >
                <View style={[styles.badge, { backgroundColor: badge }]}>
                  <Icon name={icon} size={25} color={toneColor} />
                </View>
                <Text
                  accessibilityRole="header"
                  style={[styles.title, { color: c.fg }]}
                >
                  {current.title}
                </Text>
                {!!current.description && (
                  <Text style={[typography.body, { color: c.muted }]}>
                    {current.description}
                  </Text>
                )}
                {details.length > 0 && (
                  <View
                    style={[
                      styles.details,
                      { backgroundColor: c.bg, borderColor: c.border },
                    ]}
                  >
                    {details.map((item, index) => (
                      <View
                        key={item.label + index}
                        accessible
                        accessibilityLabel={item.label + ": " + item.value}
                        style={[
                          styles.detailRow,
                          index > 0 && {
                            borderTopWidth: StyleSheet.hairlineWidth,
                            borderTopColor: c.border,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            typography.caption,
                            { color: c.muted, flexShrink: 0 },
                          ]}
                        >
                          {item.label}
                        </Text>
                        <Text style={[styles.detailValue, { color: c.fg }]}>
                          {item.value}
                        </Text>
                      </View>
                    ))}
                  </View>
                )}
                {!!current.content && (
                  <View style={{ gap: spacing.md }}>{current.content}</View>
                )}
                {!!error && (
                  <View
                    accessibilityRole="alert"
                    accessibilityLiveRegion="assertive"
                    style={[
                      styles.error,
                      {
                        backgroundColor: mixColor(
                          ground,
                          c.danger,
                          c.dark ? 0.22 : 0.1,
                        ),
                        borderColor: mixColor(ground, c.danger, 0.4),
                      },
                    ]}
                  >
                    <Icon name="alert" size={17} color={c.danger} />
                    <Text
                      style={[typography.caption, { color: c.danger, flex: 1 }]}
                    >
                      {error}
                    </Text>
                  </View>
                )}
              </ScrollView>

              <View
                style={[
                  styles.footer,
                  {
                    borderTopColor: c.border,
                    backgroundColor: ground,
                    paddingBottom:
                      spacing.lg +
                      (sheet ? Math.max(insets.bottom, spacing.sm) : 0),
                    flexDirection: sheet ? "column" : "row",
                  },
                ]}
              >
                {!current.hideCancel && (
                  <View style={sheet ? styles.grow : undefined}>
                    <Btn
                      title={current.cancelLabel ?? "Cancel"}
                      quiet
                      disabled={busy}
                      onPress={cancel}
                    />
                  </View>
                )}
                <View style={sheet ? styles.grow : undefined}>
                  <Btn
                    title={current.confirmLabel ?? "Confirm"}
                    primary={!destructive}
                    danger={destructive}
                    loading={busy}
                    disabled={busy}
                    onPress={confirm}
                  />
                </View>
              </View>
            </Animated.View>
          </View>
        </KeyboardAvoidingView>
      </TooltipHost>
    </Modal>
  );
}

/** The one call site API screens use. */
export function usePopup() {
  return {
    confirm: confirmPopup,
    notify: notifyPopup,
    show: openPopup,
  };
}

const styles = StyleSheet.create({
  frame: { flex: 1 },
  sheet: {
    width: "100%",
    maxHeight: "90%",
    borderWidth: StyleSheet.hairlineWidth,
    boxShadow: shadow.sheet,
    overflow: "hidden",
  },
  sheetPhone: {
    maxWidth: 560,
    alignSelf: "center",
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
  },
  sheetWide: {
    maxWidth: 440,
    alignSelf: "center",
    borderRadius: layout.radius,
  },
  grabberWrap: {
    height: 22,
    alignItems: "center",
    justifyContent: "flex-end",
    paddingBottom: 6,
  },
  grabber: { width: 38, height: 4, borderRadius: 2 },
  close: {
    position: "absolute",
    end: spacing.md,
    zIndex: 2,
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
  },
  body: {
    padding: spacing.xl,
    paddingTop: spacing.md,
    gap: spacing.md,
  },
  badge: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.xs,
  },
  title: {
    ...typography.section,
    fontSize: 21,
    lineHeight: 28,
    paddingEnd: 32,
  },
  details: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 16,
    overflow: "hidden",
    marginTop: spacing.xs,
  },
  detailRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    minHeight: 42,
  },
  detailValue: {
    ...typography.bodyStrong,
    fontSize: 14,
    lineHeight: 20,
    flexShrink: 1,
    textAlign: "right",
    maxWidth: "66%",
  },
  error: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 14,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
  },
  footer: {
    gap: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    padding: spacing.lg,
    flexWrap: "wrap",
    justifyContent: "flex-end",
  },
  grow: { width: "100%" },
});
