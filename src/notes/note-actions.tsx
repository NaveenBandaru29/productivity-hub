import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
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
import { shadow, typography } from "../hub/design";
import { formatDate } from "../hub/format-date";
import { Icon, type IconName } from "../hub/icons";
import { Touch, useQuietMotion } from "../hub/motion";
import { usePopup } from "../hub/popup";
import { Btn, run, useColors } from "../hub/ui";
import { moveNote, persistNote } from "./actions";
import { titleOf, type NoteRow } from "./model";
import { PaperAction, Rule } from "./paper";

function MenuAction({
  label,
  icon,
  onPress,
  disabled,
  destructive = false,
}: {
  label: string;
  icon: IconName;
  onPress: () => unknown;
  disabled: boolean;
  destructive?: boolean;
}) {
  const c = useColors();
  const ink = destructive ? c.danger : c.fg;
  return (
    <Touch
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={() => run(onPress)}
      style={styles.action}
    >
      <Icon name={icon} color={ink} size={20} />
      <Text style={[typography.body, { color: ink, flexShrink: 1 }]}>
        {label}
      </Text>
    </Touch>
  );
}

export function NoteActions({
  item,
  onClose,
}: {
  item: NoteRow;
  onClose: () => void;
}) {
  const c = useColors();
  const quiet = useQuietMotion();
  const { confirm } = usePopup();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  const afterExit = useRef<(() => void) | null>(null);
  const [progress] = useState(() => new Animated.Value(quiet ? 1 : 0));
  const note = item.value;
  const trash = note.state === "trash";
  const dangerLabel = trash ? "Erase permanently" : "Move to Trash";

  useEffect(() => {
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: quiet ? 0 : 200,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== "web",
    });
    animation.start();
    return () => animation.stop();
  }, [progress, quiet]);

  function exit() {
    Animated.timing(progress, {
      toValue: 0,
      duration: quiet ? 0 : 150,
      easing: Easing.in(Easing.quad),
      useNativeDriver: Platform.OS !== "web",
    }).start(({ finished }) => {
      if (!finished) return;
      const next = afterExit.current;
      afterExit.current = null;
      onClose();
      // Let this Modal unmount before the shared popup is presented. Two
      // modals in the same tick can leave the closing sheet painted on top.
      if (next) setTimeout(next, 260);
    });
  }
  function dismiss() {
    if (locked.current) return;
    locked.current = true;
    exit();
  }
  async function apply(change: () => Promise<unknown>) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    try {
      await change();
      exit();
    } catch (error) {
      locked.current = false;
      setBusy(false);
      throw error;
    }
  }
  function requestDestructive() {
    if (locked.current) return;
    locked.current = true;
    afterExit.current = () => {
      void confirm({
        tone: "danger",
        icon: "delete",
        title: trash
          ? "Erase this note permanently?"
          : "Move this note to Trash?",
        description: trash
          ? "The note and its reminder will be erased from this device. This cannot be undone."
          : "You can restore the note from Trash later. Any reminder linked to it will be removed.",
        details: [
          { label: "Note", value: titleOf(note) },
          { label: "Last edited", value: formatDate(new Date(item.updated)) },
          ...(note.labels.length
            ? [
                {
                  label: "Labels",
                  value: note.labels.map((label) => "#" + label).join(", "),
                },
              ]
            : []),
        ],
        confirmLabel: trash ? "Erase note" : "Move to Trash",
        cancelLabel: "Keep note",
        onConfirm: () => moveNote(item.id, trash ? "erase" : "trash"),
      });
    };
    exit();
  }

  return (
    <Modal
      transparent
      visible
      animationType="none"
      onRequestClose={dismiss}
      statusBarTranslucent
    >
      <View
        style={[
          styles.frame,
          {
            justifyContent: width < 600 ? "flex-end" : "center",
            paddingTop: insets.top + 12,
            paddingBottom: insets.bottom + 12,
          },
        ]}
      >
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            {
              opacity: progress,
              backgroundColor: c.dark
                ? "rgba(0,0,0,0.65)"
                : "rgba(0,0,0,0.32)",
            },
          ]}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Dismiss note actions"
            style={StyleSheet.absoluteFill}
            onPress={dismiss}
          />
        </Animated.View>
        <Animated.View
          accessibilityViewIsModal
          style={[
            styles.sheet,
            {
              backgroundColor: c.surface,
              borderColor: c.border,
              opacity: progress,
              transform: [
                {
                  translateY: quiet
                    ? 0
                    : progress.interpolate({
                        inputRange: [0, 1],
                        outputRange: [18, 0],
                      }),
                },
              ],
            },
          ]}
        >
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.content}
          >
            <View style={styles.header}>
              <Text
                accessibilityRole="header"
                numberOfLines={2}
                style={[
                  typography.section,
                  { color: c.fg, flex: 1 },
                ]}
              >
                {titleOf(note)}
              </Text>
              <PaperAction label="Close menu" icon="close" onPress={dismiss} />
            </View>
            <Rule />
            {!trash && (
              <>
                <MenuAction
                  label={note.pinned ? "Unpin note" : "Pin note"}
                  icon="pin"
                  disabled={busy}
                  onPress={() =>
                    apply(() =>
                      persistNote(item.id, note, { pinned: !note.pinned }),
                    )
                  }
                />
                <MenuAction
                  label={note.favorite ? "Remove favorite" : "Favorite note"}
                  icon="star"
                  disabled={busy}
                  onPress={() =>
                    apply(() =>
                      persistNote(item.id, note, { favorite: !note.favorite }),
                    )
                  }
                />
              </>
            )}
            <MenuAction
              label={note.state === "active" ? "Archive note" : "Restore note"}
              icon="archive"
              disabled={busy}
              onPress={() =>
                apply(() =>
                  moveNote(
                    item.id,
                    note.state === "active" ? "archive" : "restore",
                  ),
                )
              }
            />
            <Rule />
            <MenuAction
              label={dangerLabel}
              icon="delete"
              disabled={busy}
              destructive
              onPress={requestDestructive}
            />
            <Btn
              title="Close"
              quiet
              disabled={busy}
              onPress={dismiss}
            />
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1, alignItems: "center", paddingHorizontal: 12 },
  sheet: {
    width: "100%",
    maxWidth: 400,
    maxHeight: "100%",
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 26,
    overflow: "hidden",
    boxShadow: shadow.sheet,
  },
  content: { paddingHorizontal: 20, paddingVertical: 10 },
  header: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    minHeight: 52,
  },
  action: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    minHeight: 50,
    paddingVertical: 10,
    paddingHorizontal: 4,
    borderRadius: 14,
  },
});
