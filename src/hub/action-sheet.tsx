import { TooltipHost } from "./tooltip";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Keyboard,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  Platform,
  View,
  useWindowDimensions,
  type LayoutChangeEvent,
  type TextInputProps,
} from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";
import BottomSheet, {
  BottomSheetTextInput,
  BottomSheetBackdrop,
  BottomSheetScrollView,
  BottomSheetFooter,
  type BottomSheetBackdropProps,
  type BottomSheetFooterProps,
  type BottomSheetScrollViewMethods,
} from "@gorhom/bottom-sheet";
import { layout, spacing, typography } from "./design";
import { Touch, useQuietMotion } from "./motion";
import { Icon } from "./icons";
import { useColors } from "./theme";
import { fieldScrollDelta, type VisibleArea } from "./keyboard-geometry";
import {
  FocusField,
  useKeyboardField,
  type FocusHandler,
  type Measurable,
} from "./keyboard-scroll";
import { observeKeyboard } from "./keyboard-viewport";
import { usePopup } from "./popup";
import { useCloseOnLeave } from "./close-on-leave";

// The native sheet tracks focus via a TextInput API absent on web.
const Input = Platform.OS === "web" ? TextInput : BottomSheetTextInput;
export function SheetField({
  label,
  inputRef,
  ...props
}: TextInputProps & {
  label: string;
  inputRef?: React.Ref<React.ComponentRef<typeof TextInput>>;
}) {
  const c = useColors();
  const { ref, reveal, blur } = useKeyboardField<React.ComponentRef<typeof View>>();
  const [focused, setFocus] = useState(false);
  return (
    <View ref={ref} collapsable={false} style={{ gap: 6 }}>
      <Text style={[typography.label, { color: c.muted }]}>{label}</Text>
      <Input
        // Both inputs expose the same focus methods; only their types differ.
        ref={inputRef as never}
        accessibilityLabel={label}
        placeholderTextColor={c.muted}
        style={[
          typography.body,
          {
            backgroundColor: c.surface,
            color: c.fg,
            borderColor: focused ? c.accent : c.outline,
            borderWidth: 1,
            padding: 12,
            minHeight: 50,
            borderRadius: layout.controlRadius,
            // The border marks focus on native; the outline thickens it on web.
            outlineWidth: focused ? 1 : 0,
            outlineStyle: "solid",
            outlineColor: c.accent,
          },
        ]}
        {...props}
        onFocus={(e) => {
          setFocus(true);
          reveal();
          props.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocus(false);
          blur();
          props.onBlur?.(e);
        }}
      />
    </View>
  );
}

// Close to Android's own keyboard curve, so the two arrive together.
const liftTiming = {
  duration: 300,
  easing: Easing.out(Easing.quad),
  reduceMotion: ReduceMotion.System,
};

// Critically damped, so the sheet follows a flick and lands without a bounce.
// The library reads any `duration` as a timing curve, so this spring is physical.
const sheetSpring = {
  stiffness: 320,
  damping: 36,
  mass: 1,
  overshootClamping: true,
};

function coveredBy(area: VisibleArea | null, hostHeight: number) {
  return Platform.OS === "ios" || !area || !hostHeight
    ? 0
    : Math.max(0, hostHeight - area.bottom);
}

/**
 * Keeps a sheet above the keyboard and the field being typed in within view.
 * iOS lifts the sheet itself. Android draws edge to edge and never resizes the
 * window, and browsers only shrink the visual viewport, so there the whole
 * sheet moves up by the covered height and its own height is capped to fit.
 */
function useSheetKeyboard(
  scroll: React.RefObject<BottomSheetScrollViewMethods | null>,
  content: React.RefObject<React.ComponentRef<typeof View> | null>,
  quiet: boolean,
  footer: number,
) {
  const [hostHeight, setHostHeight] = useState(0);
  const [area, setArea] = useState<VisibleArea | null>(null);
  const field = useRef<Parameters<FocusHandler>[0] | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const offset = useSharedValue(0);
  const covered = coveredBy(area, hostHeight);
  const host = useRef(0);
  const move = useCallback(
    (next: VisibleArea | null) => {
      const top = -coveredBy(next, host.current);
      offset.set(quiet ? top : withTiming(top, liftTiming));
    },
    [offset, quiet],
  );
  const latest = useRef(move);
  useEffect(() => {
    latest.current = move;
  }, [move]);
  useEffect(() => {
    Keyboard.dismiss();
    const stop = observeKeyboard((next) => {
      // Start before React renders the new height limit, or the keyboard is
      // already up while the sheet still waits behind it.
      latest.current(next);
      setArea(next);
    });
    return () => {
      stop();
      clearTimeout(timer.current);
    };
  }, []);
  // The window can also change size on its own, such as when the phone turns.
  useEffect(() => move(area), [area, hostHeight, move]);
  const lift = useAnimatedStyle(() => ({
    transform: [{ translateY: offset.get() }],
  }));
  const reveal = useCallback(() => {
    clearTimeout(timer.current);
    const bottom = area?.bottom;
    if (bottom === undefined || !field.current) return;
    // Measure once the sheet has settled at its new height.
    timer.current = setTimeout(() => {
      const view = scroll.current as unknown as Measurable | null;
      const anchor = field.current?.current;
      if (!view?.measureInWindow || !anchor || !content.current) return;
      view.measureInWindow((_x, top, _w, height) => {
        content.current?.measureInWindow((_cx, contentTop) => {
          anchor.measureInWindow((_fx, y, _fw, h) => {
            if (!h || !height) return;
            // Off iOS the lifted sheet already ends at the keyboard, so only
            // positions inside the sheet matter, moving or not.
            const end =
              Platform.OS === "ios"
                ? Math.min(top + height, bottom)
                : top + height;
            const visible = { top, bottom: end - footer };
            const delta = fieldScrollDelta(visible, y, h, 0);
            if (Math.abs(delta) >= 1)
              scroll.current?.scrollTo({
                y: Math.max(0, top - contentTop + delta),
                animated: !quiet,
              });
          });
        });
      });
    }, 360);
  }, [area, content, footer, quiet, scroll]);
  useEffect(reveal, [reveal]);
  const focus = useCallback<FocusHandler>(
    (anchor, actionSpace) => {
      if (actionSpace === null) {
        if (field.current === anchor) field.current = null;
        return;
      }
      field.current = anchor;
      reveal();
    },
    [reveal],
  );
  return {
    covered,
    lift,
    hostHeight,
    onLayout: (e: LayoutChangeEvent) => {
      host.current = e.nativeEvent.layout.height;
      setHostHeight(host.current);
    },
    focus,
  };
}

const SheetActions = React.createContext<React.ReactNode>(null);

// Reads its buttons from context so a new render never remounts a pressed one.
function Actions(props: BottomSheetFooterProps) {
  return (
    <BottomSheetFooter {...props}>
      {React.useContext(SheetActions)}
    </BottomSheetFooter>
  );
}

// A transparent host keeps focus and Android Back inside the sheet even
// when the caller is in a native stack or a scrollable settings page.
export function ActionSheet({
  title,
  subtitle,
  sheetRef,
  busy = false,
  closeLabel,
  onClose,
  drawing = false,
  actions,
  form,
  children,
}: {
  title: string;
  subtitle?: string;
  sheetRef?: React.RefObject<BottomSheet | null>;
  busy?: boolean;
  closeLabel: string;
  onClose: () => void;
  drawing?: boolean;
  /** Save or Apply for a long sheet. It stays in view, above the keyboard. */
  actions?: React.ReactNode;
  /** The values being edited. Once they change, closing asks first. */
  form?: unknown;
  children: React.ReactNode;
}) {
  const c = useColors();
  const internalRef = useRef<BottomSheet>(null);
  const ref = sheetRef ?? internalRef;
  const { height, width } = useWindowDimensions();
  const insets = React.useContext(SafeAreaInsetsContext) ?? {
    top: 0,
    bottom: 0,
  };
  const quiet = useQuietMotion();
  const { confirm } = usePopup();
  const snapshot = form === undefined ? "" : JSON.stringify(form);
  const [initial] = useState(snapshot);
  const dirty = snapshot !== initial;
  const close = () => {
    if (busy) return;
    if (!dirty) {
      ref.current?.close();
      return;
    }
    void confirm({
      id: "leave-sheet",
      tone: "warning",
      icon: "warning",
      title: "Discard these changes?",
      description: "Your changes here are not saved yet.",
      confirmLabel: "Discard changes",
      cancelLabel: "Keep editing",
      destructive: true,
      onConfirm: () => ref.current?.close(),
    });
  };
  // An action in the sheet that opens another screen, or a tapped
  // notification, leaves this one: the sheet goes with it rather than
  // covering the new screen.
  useCloseOnLeave(onClose);
  const requestClose = useRef(close);
  useEffect(() => {
    requestClose.current = close;
  });
  const [actionsHeight, setActionsHeight] = useState(0);
  const scroll = useRef<BottomSheetScrollViewMethods>(null);
  const content = useRef<React.ComponentRef<typeof View>>(null);
  const { covered, lift, hostHeight, onLayout, focus } = useSheetKeyboard(
    scroll,
    content,
    quiet,
    actions ? actionsHeight : 0,
  );
  const available = hostHeight || height;
  const backdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop
        {...props}
        appearsOnIndex={0}
        disappearsOnIndex={-1}
        // "none" would ignore the tap. Position 0 is where the sheet already is.
        pressBehavior={busy ? "none" : dirty ? 0 : "close"}
        onPress={() => {
          if (dirty) requestClose.current();
        }}
        accessibilityLabel={"Dismiss " + title}
        opacity={c.dark ? 0.64 : 0.35}
      />
    ),
    [title, c.dark, busy, dirty],
  );
  return (
    <Modal
      transparent
      visible
      animationType="none"
      onRequestClose={close}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <GestureHandlerRootView style={{ flex: 1 }} onLayout={onLayout}>
        <Animated.View style={[{ flex: 1 }, lift]}>
        {/* Carries the sheet down to the keyboard while both are moving. */}
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: "100%",
            height: hostHeight,
            left: Math.max(0, (width - layout.formWidth) / 2),
            right: Math.max(0, (width - layout.formWidth) / 2),
            backgroundColor: c.dark ? c.elevated : c.surface,
          }}
        />
        <FocusField.Provider value={focus}>
        <SheetActions.Provider
          value={
            actions && (
              <View
                onLayout={(e) => setActionsHeight(e.nativeEvent.layout.height)}
                style={{
                  gap: spacing.sm,
                  paddingHorizontal: spacing.lg,
                  paddingTop: spacing.md,
                  paddingBottom: covered
                    ? spacing.md
                    : Math.max(insets.bottom, spacing.md),
                  borderTopWidth: StyleSheet.hairlineWidth,
                  borderTopColor: c.border,
                  backgroundColor: c.dark ? c.elevated : c.surface,
                }}
              >
                {actions}
              </View>
            )
          }
        >
        <TooltipHost>
          <BottomSheet
            ref={ref}
            enablePanDownToClose={!busy && !dirty}
            enableBlurKeyboardOnGesture
            keyboardBlurBehavior="restore"
            android_keyboardInputMode="adjustResize"
            enableDynamicSizing
            enableContentPanningGesture={!drawing}
            maxDynamicContentSize={Math.min(
              // With the keyboard up the sheet may use all the space that is left.
              covered ? Infinity : available * 0.88,
              available - covered - insets.top - spacing.md,
            )}
            style={{
              marginHorizontal: Math.max(0, (width - layout.formWidth) / 2),
            }}
            backgroundStyle={{
              backgroundColor: c.dark ? c.elevated : c.surface,
              borderTopLeftRadius: 26,
              borderTopRightRadius: 26,
            }}
            handleIndicatorStyle={{ backgroundColor: c.outline, width: 40 }}
            backdropComponent={backdrop}
            footerComponent={actions ? Actions : undefined}
            overrideReduceMotion={
              quiet ? ReduceMotion.Always : ReduceMotion.System
            }
            animateOnMount={!quiet}
            animationConfigs={sheetSpring}
            accessible={false}
            onClose={onClose}
          >
            <BottomSheetScrollView
              ref={scroll}
              enableFooterMarginAdjustment={!!actions}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{
                paddingHorizontal: spacing.lg,
                paddingBottom: covered || actions
                  ? spacing.lg
                  : Math.max(insets.bottom, spacing.lg),
              }}
            >
              <View ref={content} collapsable={false} style={{ gap: spacing.md }}>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: spacing.sm,
                }}
              >
                <View style={{ flex: 1, gap: 3 }}>
                  <Text
                    numberOfLines={2}
                    accessibilityRole="header"
                    style={[typography.section, { color: c.fg }]}
                  >
                    {title}
                  </Text>
                  {subtitle && (
                    <Text style={[typography.numeric, { color: c.muted }]}>
                      {subtitle}
                    </Text>
                  )}
                </View>
                <Touch
                  disabled={busy}
                  tooltip
                  accessibilityLabel={closeLabel}
                  accessibilityRole="button"
                  onPress={close}
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 22,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: c.wash,
                  }}
                >
                  <Icon name="close" color={c.fg} size={18} />
                </Touch>
              </View>
              {children}
              </View>
            </BottomSheetScrollView>
          </BottomSheet>
        </TooltipHost>
        </SheetActions.Provider>
        {/* Continues the sheet below itself while the keyboard slides. */}
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: "100%",
            left: Math.max(0, (width - layout.formWidth) / 2),
            right: Math.max(0, (width - layout.formWidth) / 2),
            height: covered,
            backgroundColor: c.dark ? c.elevated : c.surface,
          }}
        />
        </FocusField.Provider>
        </Animated.View>
      </GestureHandlerRootView>
    </Modal>
  );
}
