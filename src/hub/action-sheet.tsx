import { TooltipHost } from "./tooltip";
import React, { useCallback, useEffect, useRef } from "react";
import {
  Keyboard,
  Modal,
  Text,
  TextInput,
  Platform,
  View,
  useWindowDimensions,
  type TextInputProps,
} from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { ReduceMotion } from "react-native-reanimated";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";
import BottomSheet, {
  BottomSheetTextInput,
  BottomSheetBackdrop,
  BottomSheetScrollView,
  type BottomSheetBackdropProps,
} from "@gorhom/bottom-sheet";
import { layout, spacing, typography } from "./design";
import { Touch, useQuietMotion } from "./motion";
import { Icon } from "./icons";
import { useColors } from "./theme";
import { observeKeyboard } from "./keyboard-viewport";

// The native sheet tracks focus via a TextInput API absent on web.
const Input = Platform.OS === "web" ? TextInput : BottomSheetTextInput;
export function SheetField({
  label,
  ...props
}: TextInputProps & { label: string }) {
  const c = useColors();
  return (
    <View style={{ gap: 6 }}>
      <Text style={[typography.label, { color: c.muted }]}>{label}</Text>
      <Input
        accessibilityLabel={label}
        placeholderTextColor={c.muted}
        style={[
          typography.body,
          {
            backgroundColor: c.bg,
            color: c.fg,
            borderColor: c.accent,
            borderWidth: 1,
            padding: 12,
            minHeight: 48,
            borderRadius: 12,
          },
        ]}
        {...props}
      />
    </View>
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
  children,
}: {
  title: string;
  subtitle?: string;
  sheetRef?: React.RefObject<BottomSheet | null>;
  busy?: boolean;
  closeLabel: string;
  onClose: () => void;
  drawing?: boolean;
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
  const close = () => {
    if (!busy) ref.current?.close();
  };
  const [covered, setCovered] = React.useState(0);
  useEffect(() => {
    Keyboard.dismiss();
    if (Platform.OS === "web") {
      return observeKeyboard((area) =>
        setCovered(area ? Math.max(0, window.innerHeight - area.bottom) : 0),
      );
    }
  }, []);
  const backdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop
        {...props}
        appearsOnIndex={0}
        disappearsOnIndex={-1}
        pressBehavior={busy ? "none" : "close"}
        accessibilityLabel={"Dismiss " + title}
        opacity={c.dark ? 0.64 : 0.35}
      />
    ),
    [title, c.dark, busy],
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
      <GestureHandlerRootView style={{
          flex: 1,
          // Gorhom measures the full web window. Shrinking its host clips the
          // content before the sheet can settle at its new snap point.
          transform: covered ? [{ translateY: -covered }] : undefined,
        }}>
        <TooltipHost>
          <BottomSheet
            ref={ref}
            enablePanDownToClose={!busy}
            enableBlurKeyboardOnGesture
            keyboardBlurBehavior="restore"
            android_keyboardInputMode="adjustResize"
            enableDynamicSizing
            enableContentPanningGesture={!drawing}
            maxDynamicContentSize={Math.min(
              height * 0.88,
              height - insets.top - spacing.md,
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
            overrideReduceMotion={
              quiet ? ReduceMotion.Always : ReduceMotion.System
            }
            animateOnMount={!quiet}
            accessible={false}
            onClose={onClose}
          >
            <BottomSheetScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{
                paddingHorizontal: spacing.lg,
                paddingBottom: Math.max(insets.bottom, spacing.lg),
                gap: spacing.md,
              }}
            >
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
            </BottomSheetScrollView>
          </BottomSheet>
        </TooltipHost>
      </GestureHandlerRootView>
    </Modal>
  );
}
