import { convertLegacy } from "./document";
import { usePopup } from "../hub/popup";
import React, { useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { Btn, Field, useColors } from "../hub/ui";
import { fonts, shadow, spacing, typography } from "../hub/design";
import { Icon } from "../hub/icons";
import { paper, Rule } from "./paper";
import { blankNote } from "./model";
import { newId, persistNote } from "./actions";

export function QuickCapture({
  onSaved,
  autoFocus,
}: {
  onSaved?: () => void;
  autoFocus?: boolean;
}) {
  const c = useColors();
  const [text, setText] = useState("");
  const [saved, setSaved] = useState("");
  const [busy, setBusy] = useState(false);
  const { confirm } = usePopup();
  function requestSave() {
    if (!text.trim() || busyRef.current) return;
    void confirm({
      tone: "info",
      icon: "note",
      title: "Save this thought?",
      description:
        "Add this entry to Quick Thoughts. You can edit or delete it later.",
      details: [{ label: "Thought", value: text.trim() }],
      confirmLabel: "Save thought",
      cancelLabel: "Keep writing",
      onConfirm: capture,
    });
  }
  const busyRef = useRef(false);
  async function capture() {
    if (!text.trim() || busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    try {
      const id = newId();
      await persistNote(id, blankNote(), {
        body: convertLegacy(text.trim()),
        quick: true,
      });
      setText("");
      setSaved(id);
      onSaved?.();
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }
  return (
    <View
      style={[
        styles.capture,
        {
          backgroundColor: c.surface,
          borderColor: c.border,
          boxShadow: shadow.card,
        },
      ]}
    >
      <View
        pointerEvents="none"
        style={[styles.rule, { backgroundColor: c.accent }]}
      />
      <View style={paper.spread}>
        <View style={paper.centered}>
          <View style={[styles.badge, { backgroundColor: c.wash }]}>
            <Icon name="pen" color={c.accent} size={15} />
          </View>
          <Text
            style={[
              typography.eyebrow,
              { color: c.accent, textTransform: "uppercase" },
            ]}
          >
            Quick thought
          </Text>
        </View>
        {!!saved && (
          <Btn
            title="Open saved thought"
            quiet
            icon="arrow"
            onPress={() =>
              router.push({ pathname: "/note", params: { id: saved } })
            }
          />
        )}
      </View>
      <View style={styles.row}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Field
            autoFocus={autoFocus}
            hideLabel
            label="Capture a thought"
            placeholder="What’s on your mind?"
            style={[paper.field, styles.input]}
            value={text}
            editable={!busy}
            onChangeText={(s) => {
              setText(s);
              setSaved("");
            }}
            returnKeyType="done"
            onSubmitEditing={requestSave}
          />
        </View>
        <Btn
          title="Save thought"
          primary
          iconOnly
          icon="arrow"
          disabled={!text.trim() || busy}
          onPress={requestSave}
        />
      </View>
      <Rule />
      <Text style={[typography.caption, { color: c.muted }]}>
        Press enter to save. Everything stays on this device.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  capture: {
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.lg,
    paddingStart: spacing.lg + 4,
    gap: spacing.sm,
    position: "relative",
    overflow: "hidden",
  },
  rule: {
    position: "absolute",
    start: 0,
    top: spacing.lg,
    bottom: spacing.lg,
    width: 3,
    borderRadius: 2,
  },
  badge: {
    width: 26,
    height: 26,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  input: {
    fontFamily: fonts.medium,
    fontSize: 16,
    lineHeight: 22,
    minHeight: 46,
  },
});
