import React, { useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import type BottomSheet from "@gorhom/bottom-sheet";
import { ActionSheet, SheetField } from "../hub/action-sheet";
import { typography } from "../hub/design";
import { formatDate } from "../hub/format-date";
import { Icon, type IconName } from "../hub/icons";
import { Touch } from "../hub/motion";
import { usePopup } from "../hub/popup";
import { run, useColors } from "../hub/ui";
import { duplicateNote, moveNote, persistNote } from "./actions";
import { parseLabels, titleOf, type NoteRow } from "./model";
import { PaperColors } from "./paper";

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
      style={[styles.action, { borderBottomColor: c.divider }]}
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
  const { confirm } = usePopup();
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  const afterExit = useRef<(() => void) | null>(null);
  const sheetRef = useRef<BottomSheet>(null);
  const note = item.value;
  const [editing, setEditing] = useState(false);
  const [labels, setLabels] = useState(note.labels.join(", "));
  const trash = note.state === "trash";
  const dangerLabel = trash ? "Erase permanently" : "Move to Trash";

  function afterClose() {
    const next = afterExit.current;
    afterExit.current = null;
    onClose();
    // Allow the native modal to leave before presenting a confirmation.
    if (next) setTimeout(next, 260);
  }
  function exit() {
    sheetRef.current?.close();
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
    <ActionSheet
      sheetRef={sheetRef}
      title={titleOf(note)}
      subtitle={formatDate(new Date(item.updated))}
      closeLabel="Close menu"
      busy={busy}
      onClose={afterClose}
    >
      {!trash && (
        <>
          <Text style={[typography.eyebrow, { color: c.muted }]}>COLOR</Text>
          <PaperColors
            value={note.color}
            disabled={busy}
            onChange={(color) =>
              run(() => apply(() => persistNote(item.id, note, { color })))
            }
          />
        </>
      )}
      <View
        style={{
          borderRadius: 16,
          borderWidth: 1,
          overflow: "hidden",
          marginVertical: 10,
          borderColor: c.border,
          backgroundColor: c.dark ? c.surface : c.bg,
        }}
      >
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
              label={
                editing
                  ? "Save labels"
                  : note.labels.length
                    ? "Edit labels"
                    : "Add label"
              }
              icon="tag"
              disabled={busy}
              onPress={() =>
                editing
                  ? apply(() =>
                      persistNote(item.id, note, {
                        labels: parseLabels(labels),
                      }),
                    )
                  : setEditing(true)
              }
            />
            {editing && (
              <View style={{ padding: 12 }}>
                <SheetField
                  label="Labels"
                  placeholder="work, ideas"
                  value={labels}
                  onChangeText={setLabels}
                  autoFocus
                  onSubmitEditing={() =>
                    run(() =>
                      apply(() =>
                        persistNote(item.id, note, {
                          labels: parseLabels(labels),
                        }),
                      ),
                    )
                  }
                />
              </View>
            )}
            <MenuAction
              label="Make a copy"
              icon="copy"
              disabled={busy}
              onPress={() => apply(() => duplicateNote(item.id))}
            />
            <MenuAction
              label={note.favorite ? "Remove favorite" : "Favorite note"}
              icon="star"
              disabled={busy}
              onPress={() =>
                apply(() =>
                  persistNote(item.id, note, {
                    favorite: !note.favorite,
                  }),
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

        <MenuAction
          label={dangerLabel}
          icon="delete"
          disabled={busy}
          destructive
          onPress={requestDestructive}
        />
      </View>
    </ActionSheet>
  );
}

const styles = StyleSheet.create({
  action: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    minHeight: 45,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
