import React, { useContext, useEffect, useState } from "react";
import {
  View,
  Text,
  RefreshControl,
  ScrollView,
  TextInput,
  Alert,
  AppState,
  TextInputProps,
  Platform,
  useWindowDimensions,
} from "react-native";
import { KeyboardScroll, useKeyboardField } from "./keyboard-scroll";
import { layout, spacing, typography } from "./design";
import { Icon, type IconName } from "./icons";
import { Touch } from "./motion";
import { SafeAreaInsetsContext, SafeAreaView } from "react-native-safe-area-context";
import { useColors } from "./theme";
export { useColors } from "./theme";
export function useNow() {
  const [now, set] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => set(new Date()), 30000);
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") set(new Date());
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, []);
  return now;
}
export function run(fn: () => unknown) {
  try {
    Promise.resolve(fn()).catch(showError);
  } catch (e) {
    showError(e);
  }
}
export function showError(e: unknown) {
  if (Platform.OS === "web") {
    window.alert(e instanceof Error ? e.message : String(e));
    return;
  }
  Alert.alert(
    "Something needs attention",
    e instanceof Error ? e.message : String(e),
  );
}
export function Label({
  children,
  small = false,
  bold = false,
}: {
  children: React.ReactNode;
  small?: boolean;
  bold?: boolean;
}) {
  const c = useColors();
  return (
    <Text
      style={{
        color: small ? c.muted : c.fg,
        ...(small ? typography.caption : typography.body),
        fontWeight: bold ? "700" : "400",
      }}
    >
      {children}
    </Text>
  );
}
export function Page({
  title,
  headerAction,
  description,
  onBack,
  backLabel = "Back",
  children,
  footer,
  narrow = false,
  onRefresh,
  scrollRef,
}: {
  title: string;
  headerAction?: React.ReactNode;
  description?: string;
  onBack?: () => void;
  backLabel?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  narrow?: boolean;
  onRefresh?: () => Promise<void>;
  scrollRef?: React.Ref<React.ComponentRef<typeof ScrollView>>;
}) {
  const c = useColors();
  const { width } = useWindowDimensions();
  const safeBottom = useContext(SafeAreaInsetsContext)?.bottom ?? 0;
  const wide = width >= layout.tablet;
  const [refreshing, setRefreshing] = useState(false);
  async function refresh() {
    if (refreshing || !onRefresh) return;
    setRefreshing(true);
    try {
      await onRefresh();
    } catch (e) {
      showError(e);
    } finally {
      setRefreshing(false);
    }
  }
  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      style={{ flex: 1, backgroundColor: c.bg }}
    >
      <KeyboardScroll
        ref={scrollRef}
        refreshControl={
          onRefresh ? (
            <RefreshControl
              refreshing={refreshing}
              onRefresh={refresh}
              tintColor={c.accent}
              colors={[c.accent]}
            />
          ) : undefined
        }
        contentContainerStyle={{
          alignSelf: "center",
          width: "100%",
          maxWidth: narrow ? layout.formWidth : layout.maxWidth,
          paddingHorizontal:
            wide ? layout.wideGutter : layout.gutter,
          paddingTop: wide ? spacing.xxl : spacing.lg,
          gap: spacing.lg,
          paddingBottom: (footer ? 84 : spacing.xxl) + safeBottom,
        }}
      >
        <View style={{ gap: spacing.sm, marginBottom: spacing.xs }}>
          {onBack && (
            <View style={{ alignSelf: "flex-start" }}>
              <Btn title={backLabel} icon="previous" quiet onPress={onBack} />
            </View>
          )}
          <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
            <Text
              accessibilityRole="header"
              style={{
                flex: 1,
                minWidth: 0,
                color: c.fg,
                ...(wide ? typography.displayWide : typography.display),
              }}
            >
              {title}
            </Text>
            {headerAction}
          </View>
          {description && <Label small>{description}</Label>}
        </View>
        {children}
      </KeyboardScroll>
      {footer}
    </SafeAreaView>
  );
}
export function Btn({
  title,
  onPress,
  primary = false,
  hint,
  icon,
  iconOnly = false,
  selected = false,
  expanded,
  disabled = false,
  quiet = false,
  danger = false,
}: {
  title: string;
  onPress: () => unknown;
  primary?: boolean;
  hint?: string;
  icon?: IconName;
  iconOnly?: boolean;
  selected?: boolean;
  expanded?: boolean;
  disabled?: boolean;
  quiet?: boolean;
  danger?: boolean;
}) {
  const c = useColors();
  const color = primary ? c.onAccent : danger ? c.danger : selected ? c.accent : c.fg;
  return (
    <Touch
      feedback={primary || selected}
      accessibilityRole="button"
      accessibilityLabel={hint ?? title}
      accessibilityState={{ selected, expanded, disabled }}
      disabled={disabled}
      onPress={() => run(onPress)}
      style={{
        minHeight: layout.touchTarget,
        justifyContent: "center",
        alignItems: "center",
        flexDirection: "row",
        gap: 7,
        minWidth: layout.touchTarget,
        maxWidth: "100%",
        paddingHorizontal: iconOnly || quiet ? spacing.sm : spacing.md,
        paddingVertical: 8,
        borderRadius: layout.controlRadius,
        borderWidth: 1,
        borderColor: primary ? c.accentFill : selected ? c.accent : quiet ? "transparent" : c.border,
        backgroundColor: primary ? c.accentFill : selected ? c.wash : quiet ? "transparent" : c.surface,
      }}
    >
      {icon && (
        <Icon
          name={icon}
          size={17}
          color={color}
          filled={icon === "star" && selected}
        />
      )}
      {!iconOnly && (
        <Text
          style={{
            color,
            flexShrink: 1,
            textAlign: "center",
            fontWeight: "600",
          }}
        >
          {title}
        </Text>
      )}
    </Touch>
  );
}
export function Row({ children }: { children: React.ReactNode }) {
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        flexWrap: "wrap",
        gap: 8,
      }}
    >
      {children}
    </View>
  );
}
export function Field({ label, actionSpace, ...props }: TextInputProps & { label: string; actionSpace?: number }) {
  const keyboard = useKeyboardField<React.ComponentRef<typeof View>>(actionSpace);
  const c = useColors();
  const [focused, setFocus] = useState(false);
  return (
    <View ref={keyboard.ref} collapsable={false} style={{ gap: 6 }}>
      <Label small>{label}</Label>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={c.muted}
        {...props}
        onFocus={(e) => {
          keyboard.reveal();
          setFocus(true);
          props.onFocus?.(e);
        }}
        onBlur={(e) => {
          keyboard.blur();
          setFocus(false);
          props.onBlur?.(e);
        }}
        style={[
          {
            color: c.fg,
            backgroundColor: c.bg,
            borderColor: focused ? c.accent : c.border,
            borderWidth: 1,
            borderRadius: layout.controlRadius,
            minHeight: props.multiline ? 88 : 46,
            paddingHorizontal: spacing.md,
            paddingVertical: spacing.md,
            textAlignVertical: props.multiline ? "top" : "center",
            outlineWidth: focused ? 2 : 0,
            outlineOffset: 2,
            outlineStyle: "solid",
            outlineColor: c.accent,
            ...typography.body,
          },
          props.style,
        ]}
      />
    </View>
  );
}
export function Add({ onPress }: { onPress: () => void }) {
  const c = useColors();
  const safeBottom = useContext(SafeAreaInsetsContext)?.bottom ?? 0;
  const { width } = useWindowDimensions();
  return (
    <Touch
      accessibilityRole="button"
      feedback
      accessibilityLabel="Add reminder"
      onPress={onPress}
      style={{
        position: "absolute",
        bottom: safeBottom + spacing.lg,
        right: Math.max(layout.gutter, (width - layout.maxWidth) / 2 + layout.wideGutter),
        paddingHorizontal: 20,
        minHeight: 52,
        flexDirection: "row",
        gap: 8,
        borderRadius: 28,
        backgroundColor: c.accentFill,
        boxShadow: "0 4px 14px #00000022",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Icon name="plus" color={c.onAccent} />
      <Text style={{ fontWeight: "700", color: c.onAccent }}>Add reminder</Text>
    </Touch>
  );
}
export function Panel({
  children,
  title,
  tinted = false,
}: {
  children: React.ReactNode;
  title?: string;
  tinted?: boolean;
}) {
  const c = useColors();
  return (
    <View
      style={{
        backgroundColor: tinted ? c.wash : c.surface,
        borderRadius: layout.radius,
        borderWidth: 1,
        borderColor: c.border,
        padding: spacing.lg,
        gap: spacing.md,
      }}
    >
      {title && (
        <Text
          accessibilityRole="header"
          style={{
            ...typography.section,
            color: c.fg,
          }}
        >
          {title}
        </Text>
      )}
      {children}
    </View>
  );
}

export function IconTile({ icon, size = 36 }: { icon: IconName; size?: number }) {
  const c = useColors();
  return (
    <View style={{
      width: size,
      height: size,
      borderRadius: Math.round(size * 0.29),
      backgroundColor: c.wash,
      alignItems: "center",
      justifyContent: "center",
    }}>
      <Icon name={icon} size={Math.round(size * 0.51)} color={c.accent} />
    </View>
  );
}
