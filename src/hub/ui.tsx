import React, { useContext, useEffect, useState } from "react";
import {
  ActivityIndicator,
  View,
  Text,
  RefreshControl,
  ScrollView,
  TextInput,
  Alert,
  AppState,
  StyleSheet,
  TextInputProps,
  Platform,
  StyleProp,
  TextStyle,
  useWindowDimensions,
} from "react-native";
import { KeyboardScroll, useKeyboardField } from "./keyboard-scroll";
import { fonts, layout, shadow, spacing, typography } from "./design";
import { contrast } from "./accent";
import { SymbolIcon } from "./symbols";
import { Icon, type IconName } from "./icons";
import { Touch, colorTransition, useQuietMotion } from "./motion";
import {
  SafeAreaInsetsContext,
  SafeAreaView,
} from "react-native-safe-area-context";
import { useColors } from "./theme";
import { hasPopupHost, openPopup } from "./popup-store";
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
  const message = e instanceof Error ? e.message : String(e);
  if (hasPopupHost()) {
    openPopup({
      tone: "error",
      title: "Something needs attention",
      description: message,
      confirmLabel: "Close",
      hideCancel: true,
    });
    return;
  }
  if (Platform.OS === "web") {
    window.alert(message);
    return;
  }
  Alert.alert("Something needs attention", message);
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
        fontFamily: bold ? fonts.semibold : fonts.regular,
      }}
    >
      {children}
    </Text>
  );
}

/**
 * The small marker that names a group of content. It sits on a hairline so it
 * reads as a section rule, not as a floating label.
 */
export function GroupLabel({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: StyleProp<TextStyle>;
}) {
  const c = useColors();
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.sm,
      }}
    >
      <Text
        accessibilityRole="header"
        style={[
          {
            ...typography.eyebrow,
            textTransform: "uppercase",
            color: c.muted,
          },
          style,
        ]}
      >
        {children}
      </Text>
      <View
        style={{
          flex: 1,
          height: StyleSheet.hairlineWidth,
          backgroundColor: c.border,
        }}
      />
    </View>
  );
}

/** A titled block of content, sized below the page title. */
export function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <View style={{ gap: spacing.lg }}>
      <GroupLabel>{title}</GroupLabel>
      <View style={{ gap: spacing.lg }}>{children}</View>
    </View>
  );
}

/**
 * The page frame. One header rhythm for the whole product: a quiet back
 * control, an accent-led eyebrow, a large title and actions at the far edge.
 */
export function Page({
  title,
  eyebrow,
  headerAction,
  titleAction,
  description,
  onBack,
  backLabel = "Back",
  children,
  footer,
  narrow = false,
  compact = false,
  fillScroll = false,
  onRefresh,
  scrollRef,
}: {
  title: string;
  eyebrow?: string;
  headerAction?: React.ReactNode;
  titleAction?: React.ReactNode;
  description?: string;
  onBack?: () => void;
  backLabel?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  narrow?: boolean;
  compact?: boolean;
  fillScroll?: boolean;
  onRefresh?: () => Promise<void>;
  scrollRef?: React.Ref<React.ComponentRef<typeof ScrollView>>;
}) {
  const c = useColors();
  const { width } = useWindowDimensions();
  const safeBottom = useContext(SafeAreaInsetsContext)?.bottom ?? 0;
  const wide = width >= layout.tablet;
  const compactHeader = !!titleAction || (!!description && !onBack && !headerAction);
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
          flexGrow: fillScroll ? 1 : undefined,
          maxWidth: narrow ? layout.formWidth : layout.maxWidth,
          paddingHorizontal: wide ? layout.wideGutter : layout.gutter,
          paddingTop: wide ? spacing.xxl : spacing.lg,
          gap: compact || compactHeader ? spacing.lg : spacing.xl + 4,
          paddingBottom: (footer ? 104 : fillScroll ? spacing.xxxl : spacing.xxl) + safeBottom,
        }}
      >
        <View style={{ gap: compactHeader ? spacing.xs : spacing.md }}>
          {(onBack || eyebrow || headerAction) && (
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: compact ? spacing.md : spacing.sm,
                minHeight: compact ? 36 : onBack || headerAction ? 44 : undefined,
              }}
            >
              {onBack && (
                <Touch
                  accessibilityRole="button"
                  tooltip
                  accessibilityLabel={backLabel}
                  onPress={onBack}
                  hitSlop={compact ? 4 : undefined}
                  style={{
                    width: compact ? 36 : 44,
                    height: compact ? 36 : 44,
                    borderRadius: 22,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: c.surface,
                    borderWidth: compact ? 1 : StyleSheet.hairlineWidth,
                    borderColor: c.border,
                    flexShrink: 0,
                  }}
                >
                  {compact ? <SymbolIcon name="previous" size={18} color={c.fg} /> : <Icon name="previous" size={20} color={c.fg} />}
                </Touch>
              )}
              <View
                style={{
                  flex: 1,
                  minWidth: 0,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                }}
              >
                {eyebrow && (
                  <>
                    <View
                      style={{
                        width: 6,
                        height: 6,
                        borderRadius: 3,
                        backgroundColor: c.accent,
                        flexShrink: 0,
                      }}
                    />
                    <Text
                      style={{
                        ...typography.eyebrow,
                        textTransform: "uppercase",
                        color: c.muted,
                        flexShrink: 1,
                      }}
                    >
                      {eyebrow}
                    </Text>
                  </>
                )}
              </View>
              {headerAction && (
                <View style={{ flexShrink: 0 }}>{headerAction}</View>
              )}
            </View>
          )}
          <View style={{ gap: compactHeader ? spacing.xs : 6 }}>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: spacing.sm,
              }}
            >
              <Text
                accessibilityRole="header"
                // The title is already display-sized; past 1.5x a single long word
                // such as "Appearance" no longer fits a 320 pt phone and is clipped.
                maxFontSizeMultiplier={1.5}
                style={{
                  color: c.fg,
                  flexShrink: 1,
                  ...(wide ? typography.displayWide : typography.display),
                }}
              >
                {title}
              </Text>
              {titleAction}
            </View>
            {description && (
              <Text
                style={{
                  ...(compactHeader ? typography.caption : typography.body),
                  color: c.muted,
                  maxWidth: 620,
                  marginTop: compactHeader ? 0 : 2,
                }}
              >
                {description}
              </Text>
            )}
          </View>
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
  loading = false,
  pill = false,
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
  loading?: boolean;
  pill?: boolean;
}) {
  const c = useColors();
  const still = useQuietMotion();
  const inactive = disabled || loading;
  const filledDanger = danger && !quiet;
  const onDanger = contrast(c.danger, "#FFFFFF") >= 4.5 ? "#FFFFFF" : "#000000";
  const filled = primary || (pill && selected);
  const color = pill && filled ? c.onSelected : primary
    ? c.onAccent
    : filledDanger
      ? onDanger
      : danger
        ? c.danger
        : selected
          ? c.accent
          : c.fg;
  const background = pill && filled ? c.selected : primary
    ? c.accentFill
    : filledDanger
      ? c.danger
      : quiet
        ? "transparent"
        : selected
          ? c.wash
          : pill ? c.wash : c.surface;
  const border = primary
    ? c.accentFill
    : filledDanger
      ? c.danger
      : quiet
        ? "transparent"
        : selected
          ? c.accent
          : c.border;
  return (
    <Touch
      feedback={primary || selected || filledDanger}
      accessibilityRole="button"
      tooltip={iconOnly}
      accessibilityLabel={hint ?? title}
      accessibilityState={{ selected, expanded, disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={() => run(onPress)}
      style={[{
        minHeight: iconOnly || pill ? layout.touchTarget : 49,
        justifyContent: "center",
        alignItems: "center",
        flexDirection: "row",
        gap: 8,
        minWidth: layout.touchTarget,
        maxWidth: "100%",
        paddingHorizontal: iconOnly ? 0 : pill ? (primary ? 16 : 11) : quiet ? 12 : 18,
        paddingVertical: quiet ? 6 : 10,
        borderRadius: pill ? 24 : iconOnly ? layout.touchTarget / 2 : layout.controlRadius,
        borderWidth: pill ? 1 : filled || filledDanger ? 0 : 1,
        borderColor: pill && filled ? background : border,
        backgroundColor: background,
        boxShadow: primary && !pill && !disabled ? shadow.control : shadow.none,
      }, !still && colorTransition]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={color} />
      ) : (
        icon && (
          <Icon
            name={icon}
            size={18}
            color={color}
            filled={icon === "star" && selected}
          />
        )
      )}
      {!iconOnly && (
        <Text
          style={{
            color,
            flexShrink: 1,
            textAlign: "center",
            ...(pill && !primary && !quiet ? typography.label : typography.button),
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
        gap: spacing.sm,
      }}
    >
      {children}
    </View>
  );
}

export function Field({
  label,
  hideLabel = false,
  actionSpace,
  ...props
}: TextInputProps & {
  label: string;
  hideLabel?: boolean;
  actionSpace?: number;
}) {
  const {
    ref: fieldRef,
    reveal,
    blur,
  } = useKeyboardField<React.ComponentRef<typeof View>>(actionSpace);
  const c = useColors();
  const [focused, setFocus] = useState(false);
  return (
    <View ref={fieldRef} collapsable={false} style={{ gap: 7 }}>
      {!hideLabel && (
        <Text style={{ ...typography.label, color: c.muted }}>{label}</Text>
      )}
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={c.muted}
        {...props}
        onFocus={(e) => {
          reveal();
          setFocus(true);
          props.onFocus?.(e);
        }}
        onBlur={(e) => {
          blur();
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
            minHeight: props.multiline ? 112 : 50,
            paddingHorizontal: 14,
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

export function Add({
  onPress,
  label = "Add reminder",
}: {
  onPress: () => void;
  label?: string;
}) {
  const c = useColors();
  const safeBottom = useContext(SafeAreaInsetsContext)?.bottom ?? 0;
  const { width } = useWindowDimensions();
  return (
    <Touch
      accessibilityRole="button"
      feedback
      accessibilityLabel={label}
      onPress={onPress}
      style={{
        position: "absolute",
        bottom: safeBottom + spacing.xl,
        right: Math.max(
          layout.gutter,
          (width - layout.maxWidth) / 2 + layout.wideGutter,
        ),
        paddingHorizontal: spacing.lg,
        maxWidth: "90%",
        minHeight: layout.touchTarget,
        paddingVertical: spacing.sm,
        flexDirection: "row",
        gap: spacing.sm,
        borderRadius: 27,
        backgroundColor: c.selected,
        alignItems: "center",
        justifyContent: "center",
        boxShadow: shadow.floating,
      }}
    >
      <SymbolIcon name="add" size={18} color={c.onSelected} />
      <Text style={{ ...typography.button, flexShrink: 1, color: c.onSelected }}>
        {label}
      </Text>
    </Touch>
  );
}

export function Panel({
  children,
  title,
  tinted = false,
  plain = false,
}: {
  children: React.ReactNode;
  title?: string;
  tinted?: boolean;
  plain?: boolean;
}) {
  const c = useColors();
  return (
    <View
      style={{
        backgroundColor: plain ? "transparent" : tinted ? c.wash : c.surface,
        borderRadius: plain ? 0 : layout.radius,
        borderWidth: plain ? 0 : StyleSheet.hairlineWidth,
        borderColor: c.border,
        padding: plain ? 0 : layout.cardPadding,
        gap: spacing.md + 2,
        boxShadow: plain ? shadow.none : shadow.card,
      }}
    >
      {title && (
        <Text
          accessibilityRole="header"
          style={{ ...typography.section, color: c.fg }}
        >
          {title}
        </Text>
      )}
      {children}
    </View>
  );
}

/**
 * A calm invitation to act. Used when a list or report has nothing to show,
 * so empty space still points somewhere useful.
 */
export function EmptyState({
  icon,
  title,
  description,
  action,
  compact = false,
}: {
  icon: IconName;
  title: string;
  description: string;
  action?: React.ReactNode;
  compact?: boolean;
}) {
  const c = useColors();
  return (
    <View
      style={{
        alignItems: "center",
        gap: spacing.sm,
        paddingVertical: compact ? spacing.lg : spacing.xl,
        paddingHorizontal: spacing.lg,
      }}
    >
      <IconTile icon={icon} size={compact ? 44 : 56} />
      <Text
        accessibilityRole="header"
        style={{
          ...typography.section,
          ...(compact ? { fontSize: 17, lineHeight: 23 } : null),
          color: c.fg,
          textAlign: "center",
          marginTop: spacing.sm,
        }}
      >
        {title}
      </Text>
      <Text
        style={{
          ...typography.caption,
          color: c.muted,
          textAlign: "center",
          maxWidth: 320,
        }}
      >
        {description}
      </Text>
      {action && <View style={{ marginTop: spacing.md }}>{action}</View>}
    </View>
  );
}

export function IconTile({
  icon,
  size = 40,
}: {
  icon: IconName;
  size?: number;
}) {
  const c = useColors();
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.32),
        backgroundColor: c.wash,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: c.border,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Icon name={icon} size={Math.round(size * 0.48)} color={c.accent} />
    </View>
  );
}
