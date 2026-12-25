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
import { KeyboardLift, KeyboardScroll, useKeyboardField, useKeyboardOpen } from "./keyboard-scroll";
import {
  fonts,
  hueColor,
  layout,
  shadow,
  spacing,
  typography,
  type Hue,
} from "./design";
import { contrast, mixColor } from "./accent";
import { SymbolIcon, type SymbolName } from "./symbols";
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

/** The heading that names a group of content. */
export function GroupLabel({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: StyleProp<TextStyle>;
}) {
  const c = useColors();
  return (
    <Text
      accessibilityRole="header"
      style={[
        styles.groupLabel,
        { color: c.muted },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

/** A Home widget's heading: what it is, how much is left, and the way in. */
export function WidgetHeading({
  title,
  count,
  link = "See all",
  label,
  onPress,
}: {
  title: string;
  count?: string;
  link?: string;
  label: string;
  onPress: () => void;
}) {
  const c = useColors();
  return (
    <View style={styles.widgetHeading}>
      <Text
        accessibilityRole="header"
        style={[typography.section, { color: c.fg, flexShrink: 1 }]}
      >
        {title}
      </Text>
      {count && (
        <Text style={[typography.numeric, { color: c.muted }]}>{count}</Text>
      )}
      <Touch
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={onPress}
        style={styles.widgetLink}
      >
        <Text style={[typography.button, { color: c.accent }]}>{link}</Text>
      </Touch>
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
    <View style={{ gap: spacing.md }}>
      <GroupLabel>{title}</GroupLabel>
      <View style={{ gap: spacing.lg }}>{children}</View>
    </View>
  );
}

/**
 * The page frame. Top-level tabs open with a large title that scrolls away.
 * Everything deeper keeps a fixed bar, so Back or Close is always in reach.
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
  actions,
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
  /** An editor's Save. It stays in view, above the keyboard. */
  actions?: React.ReactNode;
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
  const bar = !!onBack || !!headerAction;
  const frame = {
    alignSelf: "center" as const,
    width: "100%" as const,
    maxWidth: narrow ? layout.formWidth : layout.maxWidth,
    paddingHorizontal: wide ? layout.wideGutter : layout.gutter,
  };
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
  const body = (
      <KeyboardScroll
        ref={scrollRef}
        lifted={!!actions}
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
          ...frame,
          flexGrow: fillScroll ? 1 : undefined,
          paddingTop: bar ? spacing.sm : wide ? spacing.xxl : spacing.lg,
          gap: compact ? spacing.lg : spacing.xl,
          paddingBottom: (footer ? 104 : fillScroll ? spacing.xl : spacing.xxl) + (actions ? 0 : safeBottom),
        }}
      >
        {!bar && (
          <View style={styles.masthead}>
            <View style={{ flex: 1, minWidth: 0 }}>
              {eyebrow && (
                <Text style={[typography.label, { color: c.muted }]}>
                  {eyebrow}
                </Text>
              )}
              <Text
                accessibilityRole="header"
                // The title is already display-sized; past 1.5x a single long word
                // such as "Appearance" no longer fits a 320 pt phone and is clipped.
                maxFontSizeMultiplier={1.5}
                style={{
                  color: c.fg,
                  ...(wide ? typography.displayWide : typography.display),
                }}
              >
                {title}
              </Text>
            </View>
            {titleAction}
          </View>
        )}
        {description && (
          <Text
            style={[
              typography.body,
              styles.description,
              { color: c.muted, marginTop: compact ? -spacing.sm : -spacing.lg },
            ]}
          >
            {description}
          </Text>
        )}
        {children}
      </KeyboardScroll>
  );
  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      style={{ flex: 1, backgroundColor: c.bg }}
    >
      {bar && (
        <View style={[frame, styles.bar]}>
          {onBack && (
            <Touch
              accessibilityRole="button"
              tooltip
              accessibilityLabel={backLabel}
              onPress={onBack}
              style={styles.back}
            >
              <SymbolIcon name="previous" size={26} color={c.fg} />
            </Touch>
          )}
          <View style={styles.barTitle}>
            <Text
              accessibilityRole="header"
              // Two controls share this row, so a long word needs a lower cap
              // than a large title to stay inside a 320 pt phone.
              maxFontSizeMultiplier={1.3}
              style={[typography.bar, { color: c.fg }]}
            >
              {title}
            </Text>
            {eyebrow && (
              <Text style={[typography.caption, { color: c.muted }]}>
                {eyebrow}
              </Text>
            )}
          </View>
          {headerAction}
        </View>
      )}
      {actions ? (
        <KeyboardLift>
          {(open) => (
            <>
              {body}
              <View
                style={{
                  backgroundColor: c.bg,
                  borderTopWidth: StyleSheet.hairlineWidth,
                  borderTopColor: c.border,
                }}
              >
                <View
                  style={[
                    frame,
                    styles.actions,
                    { paddingBottom: spacing.md + (open ? 0 : safeBottom) },
                  ]}
                >
                  {actions}
                </View>
              </View>
            </>
          )}
        </KeyboardLift>
      ) : (
        body
      )}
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
  const color = filled ? c.onSelected
    : filledDanger
      ? onDanger
      : danger
        ? c.danger
        : selected
          ? c.accent
          : c.fg;
  const background = filled ? c.selected
    : filledDanger
      ? c.danger
      : quiet
        ? "transparent"
        : selected
          ? c.wash
          : c.surface;
  const border = filled
    ? c.selected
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
        minHeight: iconOnly || pill ? layout.touchTarget : 48,
        justifyContent: "center",
        alignItems: "center",
        flexDirection: "row",
        gap: 8,
        minWidth: layout.touchTarget,
        maxWidth: "100%",
        paddingHorizontal: iconOnly ? 0 : pill ? (primary ? 18 : 14) : quiet ? 12 : 20,
        paddingVertical: quiet ? 6 : 10,
        borderRadius: 24,
        borderWidth: 1,
        borderColor: border,
        backgroundColor: background,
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
  inputRef,
  ...props
}: TextInputProps & {
  inputRef?: React.Ref<React.ComponentRef<typeof TextInput>>;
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
        ref={inputRef}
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
            backgroundColor: c.surface,
            borderColor: focused ? c.accent : c.outline,
            borderWidth: 1,
            borderRadius: layout.controlRadius,
            minHeight: props.multiline ? 112 : 50,
            paddingHorizontal: 14,
            paddingVertical: spacing.md,
            textAlignVertical: props.multiline ? "top" : "center",
            // The border marks focus on native; the outline thickens it on web.
            outlineWidth: focused ? 1 : 0,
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
  // The keyboard pushes the button up over whatever is being typed.
  if (useKeyboardOpen()) return null;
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
        minHeight: 52,
        paddingVertical: spacing.sm,
        flexDirection: "row",
        gap: spacing.sm,
        borderRadius: 26,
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
        borderWidth: plain ? 0 : 1,
        borderColor: c.border,
        padding: plain ? 0 : layout.cardPadding,
        gap: spacing.md,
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
          ...typography.body,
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
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Icon name={icon} size={Math.round(size * 0.48)} color={c.accent} />
    </View>
  );
}

/** A tool's own icon and hue, the same wherever that tool appears. */
export function HueTile({
  icon,
  hue,
  size = 40,
}: {
  icon: SymbolName;
  hue: Hue;
  size?: number;
}) {
  const c = useColors();
  const color = hueColor(hue, c.dark);
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.3),
        backgroundColor: mixColor(c.surface, color, c.dark ? 0.18 : 0.12),
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
      }}
    >
      <SymbolIcon name={icon} size={Math.round(size * 0.52)} color={color} />
    </View>
  );
}

/**
 * Filters for the content below. One line that scrolls to the screen edge on
 * a phone, so a long set never pushes the content down; tablets have room to wrap.
 */
export function ChipRow({
  label,
  radio = false,
  children,
}: {
  label: string;
  radio?: boolean;
  children: React.ReactNode;
}) {
  const { width } = useWindowDimensions();
  const role = radio ? "radiogroup" : "group";
  if (width >= layout.tablet)
    return (
      <View role={role} accessibilityLabel={label} style={styles.chipsWrap}>
        {children}
      </View>
    );
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={styles.chipsScroll}
      contentContainerStyle={styles.chipsLine}
    >
      <View role={role} accessibilityLabel={label} style={styles.chips}>
        {children}
      </View>
    </ScrollView>
  );
}

/**
 * The end of an editor's form: deleting and other rare actions. Save lives in
 * the page's `actions` bar, and Close in the bar is the way out.
 */
export function FormActions({ children }: { children: React.ReactNode }) {
  return <View style={styles.formActions}>{children}</View>;
}

const styles = StyleSheet.create({
  groupLabel: {
    ...typography.label,
    fontFamily: fonts.semibold,
    paddingHorizontal: spacing.xs,
  },
  widgetHeading: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.xs,
  },
  widgetLink: {
    minHeight: layout.touchTarget,
    justifyContent: "center",
    marginStart: "auto",
  },
  bar: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    minHeight: 56,
    paddingVertical: spacing.xs,
  },
  back: {
    width: layout.touchTarget,
    height: layout.touchTarget,
    marginStart: -spacing.md,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: layout.touchTarget / 2,
    flexShrink: 0,
  },
  barTitle: { flex: 1, minWidth: 0 },
  masthead: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: spacing.md,
  },
  description: { maxWidth: 620 },
  chips: { flexDirection: "row", gap: spacing.sm },
  chipsWrap: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  chipsScroll: { flexGrow: 0, marginHorizontal: -layout.gutter },
  chipsLine: { paddingHorizontal: layout.gutter },
  actions: { paddingTop: spacing.md, gap: spacing.sm },
  formActions: { marginTop: "auto", paddingTop: spacing.sm, gap: spacing.sm },
});
