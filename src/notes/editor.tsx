import { usePopup } from "../hub/popup";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState, Platform, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import {
  Btn,
  Field,
  Label,
  Page,
  Panel,
  Row,
  run,
  useColors,
  useNow,
} from "../hub/ui";
import { useHub, useTimeFormat } from "../hub/storage";
import { Picker } from "../hub/picker";
import { formatDate } from "../hub/format-date";
import { clockTime, formatTime } from "../hub/format-time";
import { requestAlerts } from "../hub/notifications";
import { dayKey, shiftDay } from "../reminders/model";
import { Touch } from "../hub/motion";
import { layout, shadow, spacing, typography } from "../hub/design";
import { Icon, type IconName } from "../hub/icons";
import {
  blankNote,
  colors,
  noteTint,
  parseLabels,
  titleOf,
  type Note,
  type NoteRow,
} from "./model";
import {
  linkedReminders,
  newId,
  persistNote,
  setNoteReminder,
} from "./actions";
import { DraftWriter, type SaveStatus } from "./draft";
import { applyFormat, formats, toggleCheck, type Format } from "./formatting";
import { paper, PaperAction } from "./paper";
import { Preview } from "./preview";

const tools: Record<Format, IconName> = {
  Heading: "heading",
  Bold: "bold",
  Italic: "italic",
  "Bullet list": "list",
  Checklist: "checklist",
};
const leave = () =>
  router.canGoBack() ? router.back() : router.replace("/notes");
export default function NoteScreen() {
  const { id: routeId, draft } = useLocalSearchParams<{ id?: string; draft?: string }>();
  const [draftId] = useState(newId);
  const id = routeId ?? draftId;
  useEffect(() => {
    if (!routeId) router.setParams({ id: draftId, draft: "1" });
  }, [routeId, draftId]);
  const row = useHub((s) =>
    s.rows.find(
      (r): r is NoteRow => r.kind === "notes.note" && r.id === id,
    ),
  );
  if (row?.deleted || (routeId && !row && draft !== "1"))
    return (
      <Page narrow title="Note unavailable" onBack={leave}>
        <Label>This note may have been permanently deleted.</Label>
      </Page>
    );
  return <Editor key={id} id={id} initial={row} />;
}
function Editor({ initial, id }: { initial?: NoteRow; id: string }) {
  const c = useColors(),
    format = useTimeFormat();
  const [base] = useState(() => initial?.value ?? blankNote());
  const [note, setNote] = useState(base),
    [status, setStatus] = useState<SaveStatus>(initial ? "Saved" : "Ready");
  const current = useRef(base);
  const savePatch = useCallback(
    (patch: Partial<Note>) => persistNote(id, current.current, patch), [id],
  );
  const [writer] = useState(
    // DraftWriter stores savePatch and invokes it only when a draft flushes.
    // eslint-disable-next-line react-hooks/refs
    () =>
      new DraftWriter(
        savePatch,
        setStatus,
      ),
  );
  const rows = useHub((s) => s.rows);
  const row = rows.find(
    (r) => r.kind === "notes.note" && r.id === id,
  );
  const reminder = useMemo(() => linkedReminders(rows).get(id), [rows, id]);
  const [preview, setPreview] = useState(base.state === "trash"),
    [organize, setOrganize] = useState(false);
  const [alarm, setAlarm] = useState(false),

    [message, setMessage] = useState("");
  const { confirm } = usePopup();
  const now = useNow();
  const [labels, setLabels] = useState(base.labels.join(", "));
  const [date, setDate] = useState(
      reminder?.date ?? shiftDay(dayKey(new Date()), 1),
    ),
    [time, setTime] = useState(reminder?.time ?? "09:00");
  const selection = useRef({ start: 0, end: 0 }),
    trash = base.state === "trash";
  const hasContent = !!(note.body.trim() || note.title.trim());
  useEffect(() => {
    const save = () => {
      void writer.flush().catch(() => {});
    };
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active") save();
    });
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        save();
      }
    };
    if (Platform.OS === "web") {
      window.addEventListener("keydown", key);
      document.addEventListener("visibilitychange", save);
      window.addEventListener("pagehide", save);
    }
    return () => {
      sub.remove();
      if (Platform.OS === "web") {
        window.removeEventListener("keydown", key);
        document.removeEventListener("visibilitychange", save);
        window.removeEventListener("pagehide", save);
      }
      save();
    };
  }, [writer]);
  function edit(patch: Partial<Note>) {
    current.current = { ...current.current, ...patch };
    setNote(current.current);
    writer.change(patch);
  }
  async function exit() {
    await writer.flush();
    leave();
  }
  function requestSchedule() {
    if (new Date(date + "T" + time).getTime() <= now.getTime()) {
      setMessage("Choose a future date and time.");
      return;
    }
    void confirm({
      tone: "info",
      icon: "bell",
      title: "Save this reminder?",
      description:
        "This note will alert you at the chosen time. You can change or remove it here later.",
      details: [
        { label: "Note", value: titleOf(note) },
        {
          label: "When",
          value: formatDate(date) + " · " + formatTime(time, format),
        },
      ],
      confirmLabel: "Save reminder",
      cancelLabel: "Not now",
      onConfirm: schedule,
    });
  }
  async function schedule() {
    await writer.flush();
    await setNoteReminder(id, { date, time });
    setAlarm(false);
    setMessage("Reminder saved in Reminders.");
    await requestAlerts();
  }
  function requestRemoveReminder() {
    if (!reminder) return;
    void confirm({
      tone: "danger",
      icon: "delete",
      title: "Remove this reminder?",
      description:
        "The note stays in your notebook. The alert will be removed from this device.",
      details: [
        { label: "Note", value: titleOf(note) },
        {
          label: "Reminder",
          value:
            formatDate(reminder.date) +
            (reminder.time ? " · " + formatTime(reminder.time, format) : ""),
        },
      ],
      confirmLabel: "Remove reminder",
      cancelLabel: "Keep reminder",
      onConfirm: async () => {
        await setNoteReminder(id, null);
        setAlarm(false);
        setMessage("Reminder removed.");
      },
    });
  }
  const stamp = (value: number) => {
    const d = new Date(value);
    return (
      formatDate(d) +
      " · " +
      formatTime(clockTime(d.getHours(), d.getMinutes()), format)
    );
  };
  return (
    <Page
      narrow
      title={trash ? "Trashed note" : base.quick ? "Quick Thought" : "Note"}
      onBack={() => run(exit)}
      backLabel="Notebook"
      headerAction={
        <Text
          accessibilityLiveRegion="polite"
          style={[
            typography.caption,
            { color: status === "Save failed" ? c.danger : c.muted },
          ]}
        >
          {status}
        </Text>
      }
    >
      {status === "Save failed" && (
        <Btn title="Retry save" onPress={() => writer.flush()} />
      )}
      <View
        style={{
          backgroundColor: noteTint(note.color, c.dark, c.surface),
          borderRadius: layout.radius,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: c.border,
          boxShadow: shadow.card,
          padding: spacing.lg + 2,
          gap: spacing.md,
        }}
      >
        {preview ? (
          <>
            <Text
              accessibilityRole="header"
              style={[paper.heading, { color: c.fg }]}
            >
              {note.title || (!note.body ? titleOf(note) : "")}
            </Text>
            <Preview
              body={note.body}
              toggle={
                trash
                  ? undefined
                  : (i) => edit({ body: toggleCheck(note.body, i) })
              }
            />
          </>
        ) : (
          <>
            <Field
              hideLabel
              style={[paper.field, paper.heading]}
              label="Title"
              placeholder="Title"
              autoFocus={!initial}
              value={note.title}
              onChangeText={(title) => edit({ title })}
            />
            <Field
              hideLabel
              label="Note content"
              multiline
              placeholder="Start writing…"
              value={note.body}
              style={[paper.field, typography.body, { lineHeight: 26, minHeight: 260, textAlignVertical: "top" }]}
              onSelectionChange={(e) => {
                selection.current = e.nativeEvent.selection;
              }}
              onChangeText={(body) => edit({ body })}
            />
            <View style={{ ...paper.toolbar, borderTopWidth: 1, borderColor: c.border }}>
              {formats.map((f) => (
                <PaperAction
                  key={f}
                  label={f}
                  icon={tools[f]}
                  onPress={() =>
                    edit({
                      body: applyFormat(
                        note.body,
                        selection.current.start,
                        selection.current.end,
                        f,
                      ),
                    })
                  }
                />
              ))}
            </View>
          </>
        )}
      </View>
      {!trash && (
        <>
          <View style={paper.toolbar}>
            <PaperAction label={preview ? "Write" : "Preview"} icon={preview ? "pen" : "note"} selected={preview} onPress={() => setPreview(!preview)} />
            <PaperAction label="Labels & color" icon="palette" expanded={organize} onPress={() => setOrganize(!organize)} />
            <PaperAction label={reminder ? "Edit reminder" : "Add reminder"} icon="bell" expanded={alarm} onPress={() => setAlarm(!alarm)} />
          </View>
          {organize && (
            <Panel>
              <Field
                label="Labels"
                placeholder="work, ideas, weekend"
                value={labels}
                onChangeText={(s) => {
                  setLabels(s);
                  edit({ labels: parseLabels(s) });
                }}
              />
              <Label bold>Note color</Label>
              <Row>
                {colors.map((color) => (
                  <Touch
                    key={color}
                    accessibilityRole="button"
                    accessibilityLabel={color}
                    accessibilityState={{ selected: note.color === color }}
                    onPress={() => edit({ color })}
                    style={{
                      borderColor: note.color === color ? c.accent : c.border,
                      borderWidth: 2,
                      backgroundColor: noteTint(color, c.dark, c.surface),
                      width: 44,
                      height: 44,
                      borderRadius: 22,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {note.color === color && (
                      <Icon name="check" color={c.fg} size={18} />
                    )}
                  </Touch>
                ))}
              </Row>
            </Panel>
          )}
          {reminder && (
            <Label small>
              {"Reminder · " +
                formatDate(reminder.date) +
                (reminder.time
                  ? " · " + formatTime(reminder.time, format)
                  : "")}
            </Label>
          )}
          {alarm && (
            <Panel plain title="Remind me">
              <Label small>Local date and time</Label>
              <Row>
                <Picker mode="date" value={date} onChange={setDate} />
                <Picker mode="time" value={time} onChange={setTime} />
              </Row>
              <Row>
                <Btn
                  title="Save reminder"
                  primary
                  disabled={!hasContent}
                  onPress={requestSchedule}
                />
                {reminder && (
                  <Btn
                    title="Remove reminder"
                    onPress={requestRemoveReminder}
                  />
                )}
              </Row>
            </Panel>
          )}
          {!!message && (
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: spacing.sm,
                backgroundColor: c.wash,
                borderColor: c.border,
                borderWidth: StyleSheet.hairlineWidth,
                borderRadius: 14,
                paddingHorizontal: spacing.md,
                paddingVertical: spacing.sm + 2,
              }}
            >
              <Icon name="check" size={16} color={c.accent} />
              <Text
                accessibilityLiveRegion="polite"
                style={[typography.bodyStrong, { color: c.fg, flex: 1 }]}
              >
                {message}
              </Text>
            </View>
          )}
        </>
      )}
      {row && (
        <>
          <Label small>
            {"Created " +
              stamp(note.created) +
              " · Edited " +
              stamp(row.updated)}
          </Label>

        </>
      )}
    </Page>
  );
}
