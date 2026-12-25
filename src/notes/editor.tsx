import { ActionSheet, SheetField } from "../hub/action-sheet";
import type BottomSheet from "@gorhom/bottom-sheet";
import { AttachmentList, MediaSheet, type Selection } from "./attachments";
import { usePopup } from "../hub/popup";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  AppState,
  Platform,
  StyleSheet,
  Text,
  View,
  KeyboardAvoidingView,
  ScrollView,
} from "react-native";
import Animated from "react-native-reanimated";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { useKeyboardPadding } from "../hub/keyboard-height";
import { KeyboardScroll, useKeyboardField } from "../hub/keyboard-scroll";
import RichBody from "./rich-body";
import {
  useEditorViewport,
  useToolbarRoom,
  type ToolbarRoom,
} from "./editor-viewport";
import { Skeleton } from "../hub/loading";
import { router, useLocalSearchParams, usePreventRemove } from "expo-router";
import {
  Btn,
  Field,
  Label,
  Page,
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

import { Reveal } from "../hub/motion";
import { ProgressRing } from "../hub/progress-ring";
import { layout, spacing, typography, shadow } from "../hub/design";
import { Icon, type IconName } from "../hub/icons";
import {
  blankNote,
  noteRecord,
  noteTint,
  parseLabels,
  titleOf,
  type Note,
  type NoteRow,
} from "./model";
import {
  linkedReminders,
  moveNote,
  newId,
  persistNote,
  setNoteReminder,
} from "./actions";
import { DraftWriter, type SaveStatus } from "./draft";
import { emptyDocument, linesOf } from "./document";
import { paper, PaperAction, PaperColors } from "./paper";
const toolGroups: Record<string, IconName>[] = [
  {
    Bold: "bold",
    Italic: "italic",
    Underline: "underline",
    Strikethrough: "strike",
    "Clear formatting": "clear",
  },
  {
    "Heading 1": "h1",
    "Heading 2": "h2",
    "Bullet list": "list",
    "Numbered list": "numbered",
    Checklist: "checklist",
  },
];
const leave = () =>
  router.canGoBack() ? router.back() : router.replace("/notes");
export default function NoteScreen() {
  const {
    id: routeId,
    draft,
    checklist,
    media,
  } = useLocalSearchParams<{
    id?: string;
    draft?: string;
    checklist?: string;
    media?: string;
  }>();
  const [selection, select] = useState<Selection | null>(
    !routeId && (media === "drawing" || media === "image" || media === "voice")
      ? media
      : null,
  );
  const [draftId] = useState(newId);
  const id = routeId ?? draftId;
  useEffect(() => {
    if (!routeId) router.setParams({ id: draftId, draft: "1" });
  }, [routeId, draftId]);
  const row = useHub((s) =>
    s.rows.find((r): r is NoteRow => r.kind === "notes.note" && r.id === id),
  );
  if (
    !noteRecord.shape.id.safeParse(id).success ||
    row?.deleted ||
    (routeId && !row && draft !== "1")
  )
    return (
      <Page narrow title="Note unavailable" onBack={leave}>
        <Label>This note may have been permanently deleted.</Label>
      </Page>
    );
  return (
    <Editor
      selection={selection}
      select={select}
      key={id}
      id={id}
      initial={row}
      checklist={checklist === "1"}
    />
  );
}
function Editor({
  selection,
  select,
  initial,
  id,
  checklist,
}: {
  selection: Selection | null;
  select: (value: Selection | null) => void;
  initial?: NoteRow;
  id: string;
  checklist: boolean;
}) {
  const c = useColors(),
    format = useTimeFormat();
  const [base] = useState(
    () => initial?.value ?? { ...blankNote(), body: emptyDocument(checklist) },
  );
  const [note, setNote] = useState(base),
    [status, setStatus] = useState<SaveStatus>(initial ? "Saved" : "Ready");
  const current = useRef(base);
  const [marks, setMarks] = useState<string[]>([]);
  const { top: safeTop, bottom: safeBottom } = useSafeAreaInsets();
  const { frame, measure, bottom, room } = useEditorViewport(safeTop);
  const keyboardPadding = useKeyboardPadding({ below: safeBottom });
  const [editorReady, setEditorReady] = useState(false);
  const richRef = useRef<{ command: (name: unknown) => void }>(null);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [tool, setTool] = useState<"details" | "alarm" | "organize" | null>(
    null,
  );
  const sheetRef = useRef<BottomSheet>(null);
  const nextAction = useRef<(() => void) | null>(null);
  const [invalidTime, setInvalidTime] = useState(false);
  const [formatBar, setFormatBar] = useState(true);
  const savePatch = useCallback(
    (patch: Partial<Note>) => persistNote(id, current.current, patch),
    [id],
  );
  const [writer] = useState(
    // DraftWriter stores savePatch and invokes it only when a draft flushes.
    // eslint-disable-next-line react-hooks/refs
    () => new DraftWriter(savePatch, setStatus),
  );
  usePreventRemove(
    status === "Saving…" || status === "Save failed",
    ({ repeat }) =>
      run(async () => {
        await writer.flush();
        repeat();
      }),
  );
  const rows = useHub((s) => s.rows);
  const row = rows.find((r) => r.kind === "notes.note" && r.id === id);
  const reminder = useMemo(() => linkedReminders(rows).get(id), [rows, id]);
  const [message, setMessage] = useState("");
  const { confirm } = usePopup();
  const now = useNow();
  const [labels, setLabels] = useState(base.labels.join(", "));
  const [date, setDate] = useState(
      reminder?.date ?? shiftDay(dayKey(new Date()), 1),
    ),
    [time, setTime] = useState(reminder?.time ?? "09:00");
  const trash = base.state === "trash";
  const { words, tasks, completed } = useMemo(() => {
    const lines = linesOf(note.body);
    const tasks = lines.filter((line) => line.checked !== undefined);
    return {
      words: lines.reduce(
        (sum, line) => sum + (line.text.match(/\S+/g)?.length ?? 0),
        0,
      ),
      tasks: tasks.length,
      completed: tasks.filter((line) => line.checked).length,
    };
  }, [note.body]);
  const hasContent = !!(note.attachments?.length || words || note.title.trim());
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
  // Expo installs the DOM command proxy asynchronously on a cold open.
  const pendingCommands = useRef<string[]>([]);
  function command(name: string) {
    if (richRef.current?.command) richRef.current.command(name);
    else pendingCommands.current.push(name);
  }
  function showTools(which: "alarm" | "organize" | "details") {
    command("Blur");
    setInvalidTime(false);
    setTool(which);
  }
  function closeTool() {
    setTool(null);
    const next = nextAction.current;
    nextAction.current = null;
    // Let the native sheet leave before presenting a confirmation dialog.
    if (next) setTimeout(next, 260);
  }
  function confirmAfterClose(next: () => void) {
    nextAction.current = next;
    sheetRef.current?.close();
  }
  async function archive() {
    await writer.flush();
    await moveNote(id, base.state === "archive" ? "restore" : "archive");
    leave();
  }
  async function exit() {
    await writer.flush();
    leave();
  }
  function requestSchedule() {
    if (new Date(date + "T" + time).getTime() <= now.getTime()) {
      setInvalidTime(true);
      return;
    }
    confirmAfterClose(() =>
      confirm({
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
      }),
    );
  }
  async function schedule() {
    await writer.flush();
    await setNoteReminder(id, { date, time });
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
        await writer.flush();
        await setNoteReminder(id, null);
        setMessage("Reminder removed.");
      },
    });
  }
  const attachments = note.attachments ?? [];
  const mediaList = attachments.length > 0 && (
    <AttachmentList
      items={attachments}
      open={select}
      remove={
        trash
          ? undefined
          : (asset) =>
              edit({ attachments: attachments.filter((a) => a.id !== asset) })
      }
    />
  );
  const stamp = (value: number) => {
    const d = new Date(value);
    return (
      formatDate(d) +
      " · " +
      formatTime(clockTime(d.getHours(), d.getMinutes()), format)
    );
  };

  const bg = noteTint(note.color, c.dark, c.bg);
  const reminderButton = (
    <PaperAction
      label={reminder ? "Edit reminder" : "Add reminder"}
      icon="bell"
      selected={!!reminder}
      expanded={tool === "alarm"}
      onPress={() => showTools("alarm")}
    />
  );
  const formatting = (compact: boolean) => (
    <View
      style={[
        paper.toolbar,
        compact ? { flexWrap: "nowrap", flexGrow: 1 } : { width: "100%" },
      ]}
    >
      {toolGroups.map((group, i) => (
        <View
          key={i}
          style={{
            flexDirection: "row",
            flexGrow: 1,
            flexBasis: 222,
            justifyContent: "space-around",
            alignItems: "center",
          }}
        >
          {Object.entries(group).map(([name, icon]) => (
            <PaperAction
              key={name}
              tool
              label={name}
              icon={icon}
              selected={marks.includes(name)}
              onPress={() => command(name)}
            />
          ))}
        </View>
      ))}
    </View>
  );
  const actions = (short: boolean) => (
    <View
      style={[
        styles.line,
        { justifyContent: "space-around", paddingVertical: short ? 0 : 4 },
      ]}
    >
      <PaperAction
        label="Add attachment"
        icon="attach"
        onPress={() => {
          command("Blur");
          select("choose");
        }}
      />
      <PaperAction
        label="Labels & color"
        icon="palette"
        expanded={tool === "organize"}
        onPress={() => showTools("organize")}
      />
      <PaperAction
        tool
        label={formatBar ? "Hide formatting" : "Show formatting"}
        icon="type"
        selected={formatBar}
        expanded={formatBar}
        onPress={() => setFormatBar(!formatBar)}
      />
      <View style={{ width: 1, height: 20, backgroundColor: c.divider }} />
      <PaperAction label="Undo" icon="undo" onPress={() => command("Undo")} />
      <PaperAction label="Redo" icon="redo" onPress={() => command("Redo")} />
      <PaperAction
        label="Note details"
        icon="more"
        expanded={tool === "details"}
        onPress={() => showTools("details")}
      />
    </View>
  );
  const toolbar = (
    <Toolbar room={room}>
    {({ compact, short }) => (
    <View
      style={[
        styles.frame,
        styles.dock,
        {
          backgroundColor: c.surface,
          borderColor: c.divider,
          boxShadow: c.dark ? shadow.floatingDark : shadow.floating,
        },
        compact && { marginBottom: short ? spacing.lg : spacing.xl },
      ]}
    >
      {formatBar && (
        <Reveal
          style={[
            styles.format,
            { borderColor: c.divider },
            short && { paddingVertical: 0 },
          ]}
          exit={false}
          glide={false}
        >
          {/* One tree for both sizes: rebuilding the buttons while the keyboard
              moves would hold the toolbar still. */}
          <ScrollView
            horizontal
            scrollEnabled={compact}
            keyboardShouldPersistTaps="always"
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={[
              styles.tools,
              !compact && { width: "100%" },
            ]}
          >
            {formatting(compact)}
          </ScrollView>
        </Reveal>
      )}
      {actions(short)}
    </View>
    )}
    </Toolbar>
  );
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: bg }}>
      {tool && !trash && (
        <ActionSheet
          title={
            tool === "organize"
              ? "Labels & color"
              : tool === "alarm"
                ? "Remind me"
                : "Note details"
          }
          sheetRef={sheetRef}
          closeLabel="Close note tools"
          onClose={closeTool}
        >
          {tool === "organize" ? (
            <>
              <Label bold>Note color</Label>
              <PaperColors
                value={note.color}
                onChange={(color) => edit({ color })}
              />
              <View>
                <SheetField
                  label="Labels"
                  placeholder="work, ideas"
                  value={labels}
                  onChangeText={(value) => {
                    setLabels(value);
                    edit({ labels: parseLabels(value) });
                  }}
                />
              </View>
            </>
          ) : tool === "details" ? (
            <>
              <Label small>Stored on this device</Label>
              {row && (
                <Label small>
                  {"Created " +
                    stamp(note.created) +
                    " · Edited " +
                    stamp(row.updated)}
                </Label>
              )}
              <Row>
                <Btn
                  title={note.favorite ? "Remove favorite" : "Favorite note"}
                  icon="star"
                  onPress={() => edit({ favorite: !note.favorite })}
                />
              </Row>
            </>
          ) : (
            <>
              <Label small>Local date and time</Label>
              <Row>
                <Picker
                  compact
                  mode="date"
                  value={date}
                  onChange={(value) => {
                    setInvalidTime(false);
                    setDate(value);
                  }}
                />
                <Picker
                  compact
                  mode="time"
                  value={time}
                  onChange={(value) => {
                    setInvalidTime(false);
                    setTime(value);
                  }}
                />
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
                    onPress={() => confirmAfterClose(requestRemoveReminder)}
                  />
                )}
              </Row>

              {invalidTime && (
                <Text
                  accessibilityRole="alert"
                  style={[typography.label, { color: c.danger }]}
                >
                  Choose a future date and time.
                </Text>
              )}
              {!hasContent && (
                <Label small>
                  Add a title, some text or an attachment before setting a
                  reminder.
                </Label>
              )}
            </>
          )}
        </ActionSheet>
      )}
      {selection && (
        <MediaSheet
          note={id}
          selection={selection}
          select={select}
          readOnly={trash}
          save={(item) => {
            const items = current.current.attachments ?? [];
            edit({
              attachments: items.some((a) => a.id === item.id)
                ? items.map((a) => (a.id === item.id ? item : a))
                : [...items, item],
            });
            select(null);
            scroll.current?.scrollTo({ y: 0, animated: false });
            run(() => writer.flush());
          }}
        />
      )}
      <Animated.View
        ref={frame}
        collapsable={false}
        onLayout={measure}
        style={[{ flex: 1 }, keyboardPadding ?? { paddingBottom: bottom }]}
      >
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          keyboardVerticalOffset={Platform.OS === "ios" ? safeTop : 0}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View
            style={[
              styles.frame,
              styles.line,
              { paddingHorizontal: 8, paddingVertical: 4 },
            ]}
          >
            <PaperAction label="Notebook" icon="previous" onPress={exit} />
            <View
              style={[
                paper.centered,
                { flex: 1, justifyContent: "center", gap: 5 },
              ]}
            >
              <Icon
                name={
                  trash
                    ? "delete"
                    : status === "Saved"
                      ? "check"
                      : status === "Save failed"
                        ? "warning"
                        : status === "Saving…"
                          ? "time"
                          : "pen"
                }
                size={15}
                color={status === "Save failed" ? c.danger : c.accent}
              />
              <Text
                accessibilityLiveRegion="polite"
                style={[
                  typography.label,
                  {
                    color: status === "Save failed" ? c.danger : c.muted,
                    flexShrink: 1,
                  },
                ]}
              >
                {trash ? "Trash" : status === "Ready" ? "New note" : status}
              </Text>
            </View>
            {!trash && (
              <>
                <PaperAction
                  label={note.pinned ? "Unpin note" : "Pin note"}
                  icon="pin"
                  selected={note.pinned}
                  onPress={() => edit({ pinned: !note.pinned })}
                />
                {reminderButton}
                {hasContent && (
                  <PaperAction
                    label={
                      note.state === "archive" ? "Restore note" : "Archive note"
                    }
                    icon="archive"
                    onPress={archive}
                  />
                )}
              </>
            )}
          </View>
          {status === "Save failed" && (
            <Btn title="Retry save" onPress={() => writer.flush()} />
          )}
          <KeyboardScroll
            writing
            ref={scroll}
            contentContainerStyle={[
              styles.frame,
              {
                paddingHorizontal: 22,
                paddingTop: 12,
                paddingBottom: 36,
                gap: spacing.sm,
              },
            ]}
          >
            {!trash && (
              <>
                {reminder && (
                  <Label small>
                    {"Reminder · " +
                      formatDate(reminder.date) +
                      (reminder.time
                        ? " · " + formatTime(reminder.time, format)
                        : "")}
                  </Label>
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
            {trash ? (
              <Text style={[paper.heading, { color: c.fg }]}>
                {note.title || (!words ? titleOf(note) : "")}
              </Text>
            ) : (
              <Field
                hideLabel
                style={[
                  paper.field,
                  paper.heading,
                  {
                    paddingVertical: 2,
                    paddingHorizontal: 0,
                    minHeight: 42,
                    outlineWidth: 0,
                    letterSpacing: -0.75,
                    ...(Platform.OS === "web" && {
                      fieldSizing: "content",
                      resize: "none",
                    }),
                  },
                ]}
                label="Title"
                placeholder="Title"
                multiline
                numberOfLines={Platform.OS === "web" ? 1 : undefined}
                scrollEnabled={false}
                {...(Platform.OS === "android"
                  ? {
                      // A web view cannot take Android's keyboard from a native
                      // field, so "Next" would leave the next words in the title.
                      submitBehavior: "blurAndSubmit" as const,
                      returnKeyType: "done" as const,
                    }
                  : {
                      ...(Platform.OS === "web"
                        ? { blurOnSubmit: true }
                        : { submitBehavior: "submit" as const }),
                      returnKeyType: "next" as const,
                      onSubmitEditing: () => command("Focus"),
                    })}
                onBlur={() => run(() => writer.flush())}
                autoFocus={!initial && !selection}
                value={note.title}
                onChangeText={(title) => edit({ title })}
              />
            )}
            <View
              style={[paper.spread, styles.meta, { borderColor: c.divider }]}
            >
              <View style={[paper.centered, { flexWrap: "wrap" }]}>
                <Icon name="calendar" size={14} color={c.muted} />
                <Text style={[typography.caption, { color: c.muted }]}>
                  {formatDate(new Date(note.created))}
                </Text>
                {words > 0 && (
                  <Text style={[typography.caption, { color: c.muted }]}>
                    · {words} {words === 1 ? "word" : "words"}
                  </Text>
                )}
              </View>
              {tasks > 0 && (
                <View style={[paper.centered, { gap: 5 }]}>
                  <ProgressRing
                    value={completed / tasks}
                    size={18}
                    stroke={2.5}
                    accessibilityLabel="Checklist progress"
                  />
                  <Text style={[typography.label, { color: c.accent }]}>
                    {completed}/{tasks} done
                  </Text>
                </View>
              )}
            </View>
            {mediaList}
            <View style={{ minHeight: 220 }}>
              {!editorReady && (
                <View pointerEvents="none" style={StyleSheet.absoluteFill}>
                  <Skeleton
                    label="Opening note"
                    heights={[20, 12, 12, 12, 12, 12]}
                  />
                </View>
              )}
              <WritingSurface
                ref={richRef}
                initial={base.body}
                readOnly={trash}
                ink={c.fg}
                muted={c.muted}
                accent={c.accent}
                surface={c.surface}
                border={c.divider}
                fill={c.accentFill}
                onFill={c.onAccent}
                dom={{
                  matchContents: true,
                  scrollEnabled: false,
                  // Expo DOM otherwise claims Android drags even when this
                  // WebView is as tall as its content and cannot scroll itself.
                  nestedScrollEnabled: false,
                  bounces: false,
                  style: { backgroundColor: "transparent" },
                }}
                onReady={async () => {
                  setEditorReady(true);
                  for (const name of pendingCommands.current.splice(0))
                    command(name);
                }}
                onBody={async (body) => edit({ body })}
                onMarks={async (values) => setMarks(values)}
                onSave={async () => writer.flush()}
              />
            </View>
            {!!note.labels.length && (
              <View style={paper.toolbar}>
                {note.labels.map((label) => (
                  <Text
                    key={label}
                    style={[
                      typography.label,
                      {
                        color: c.fg,
                        backgroundColor: c.wash,
                        paddingVertical: 5,
                        paddingHorizontal: 10,
                        borderRadius: 18,
                      },
                    ]}
                  >
                    #{label}
                  </Text>
                ))}
              </View>
            )}
            {trash && row && (
              <Label small>
                {"Created " +
                  stamp(note.created) +
                  " · Edited " +
                  stamp(row.updated)}
              </Label>
            )}
          </KeyboardScroll>
          {!trash &&
            (Platform.OS === "web" ? (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  flexShrink: 0,
                }}
                onMouseDown={(event) => event.preventDefault()}
              >
                {toolbar}
              </div>
            ) : (
              toolbar
            ))}
        </KeyboardAvoidingView>
      </Animated.View>
    </SafeAreaView>
  );
}
function Toolbar({
  room,
  children,
}: {
  room: Parameters<typeof useToolbarRoom>[0];
  children: (room: ToolbarRoom) => React.ReactNode;
}) {
  return children(useToolbarRoom(room));
}
// Give KeyboardScroll a line-sized anchor instead of measuring the entire
// WebView, which can grow to many times the height of the screen.
function WritingSurface(props: React.ComponentProps<typeof RichBody>) {
  const {
    ref: caretRef,
    reveal,
    blur,
  } = useKeyboardField<React.ComponentRef<typeof View>>();
  const [top, setTop] = useState<number | null>(null);
  return (
    <View>
      <RichBody
        {...props}
        onCaret={async (y) => {
          if (y === null) blur();
          setTop(y);
        }}
      />
      {top !== null && (
        <View
          ref={caretRef}
          pointerEvents="none"
          collapsable={false}
          onLayout={reveal}
          style={{ position: "absolute", top, left: 0, width: 1, height: 28 }}
        />
      )}
    </View>
  );
}
const styles = StyleSheet.create({
  tools: { alignItems: "center", flexGrow: 1 },
  meta: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingBottom: 18,
    marginBottom: 11,
  },
  dock: {
    width: "94%",
    borderRadius: 22,
    paddingHorizontal: 6,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: spacing.lg,
  },
  format: { paddingVertical: 4, borderBottomWidth: StyleSheet.hairlineWidth },

  frame: { maxWidth: layout.formWidth, width: "100%", alignSelf: "center" },
  line: { flexDirection: "row", alignItems: "center", gap: 2 },
});
