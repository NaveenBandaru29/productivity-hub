import { ActionSheet, SheetField } from "../hub/action-sheet";
import { useKeyboardField } from "../hub/keyboard-scroll";
import { useLeaveGuard } from "../hub/leave-guard";
import { Reveal, Touch } from "../hub/motion";
import { successFeedback } from "../hub/haptics";
import { showToast } from "../hub/toast-store";
import { RepeatFields, repeatLabels } from "./repeat-fields";
import { quickAdd } from "./quick-add";
import React, { useRef, useState } from "react";
import { ScrollView, StyleSheet, TextInput, View, Text } from "react-native";
import { randomUUID } from "expo-crypto";
import { router, useLocalSearchParams } from "expo-router";
import { useHub, useTimeFormat, write } from "../hub/storage";
import { selectReminders, eventRow } from "./records";
import type { Row as StoredRow } from "../hub/backup";
import { requestAlerts } from "../hub/notifications";
import { Page, Panel, Btn, FormActions, Row, Label, useColors } from "../hub/ui";
import { usePopup } from "../hub/popup";
import { formatDate } from "../hub/format-date";
import { clockTime, formatTime } from "../hub/format-time";
import { SymbolIcon } from "../hub/symbols";
import { HeaderControl, OptionButton, ScheduleRow } from "./reminder-controls";
import { PickerButton } from "../hub/picker-button";
import { layout, spacing, typography } from "../hub/design";
import { Picker } from "../hub/picker";
import { ToggleSwitch } from "../hub/toggle-switch";
import { saveReminder, remove } from "./actions";
import {
  Details,
  Rule,
  detailsSchema,
  ruleSchema,
  dayKey,
  itemAt,
  emptyEvent,
  dateSchema,
} from "./model";
function ReminderTitleInput(props: React.ComponentProps<typeof TextInput>) {
  const {
    ref: fieldRef,
    reveal,
    blur,
  } = useKeyboardField<React.ComponentRef<typeof TextInput>>();
  return (
    <TextInput
      {...props}
      ref={fieldRef}
      onFocus={(event) => {
        reveal();
        props.onFocus?.(event);
      }}
      onBlur={(event) => {
        blur();
        props.onBlur?.(event);
      }}
    />
  );
}

/** Nine in the morning, or the next full hour once that has gone by today. */
export function suggestedTime(date: string, now: Date) {
  const hour = now.getHours();
  if (date !== dayKey(now) || hour < 9) return "09:00";
  return hour < 23 ? clockTime(hour + 1, 0) : "23:59";
}
export function Editor() {
  const p = useLocalSearchParams<{
    date?: string;
    original?: string;
    series?: string;
    action?: string;
  }>();
  const rows = useHub((s) => s.rows),
    d = selectReminders(rows),
    s = d.series.find((x) => x.id === p.series);
  const item = s && p.original ? itemAt(s, p.original, d.events) : undefined;
  const today = dayKey(new Date()),
    selected = dateSchema.safeParse(p.date).success ? p.date! : today;
  const [details, set] = useState<Details>(
    () =>
      item?.details ?? {
        title: "",
        date: selected,
        time: null,
        list: null,
        note: "",
        star: false,
      },
  );
  const [titleError, setTitleError] = useState(false);
  const [titleFocused, setTitleFocused] = useState(false);
  const [rule, setRule] = useState<Rule>(item?.series.rule ?? { kind: "once" });
  const [scope, scopeSet] = useState<"one" | "future">("one"),
    [text, setText] = useState(""),
    [quick, setQuick] = useState(false);
  const [note, showNote] = useState(false),
    [listName, setName] = useState(""),
    [newList, setNewList] = useState(false);
  const [busy, setBusy] = useState(false),
    lock = useRef(false);
  const c = useColors();
  const timeFormat = useTimeFormat();
  const { confirm } = usePopup();
  const [initial] = useState(() => ({
    details: JSON.stringify(details),
    rule: JSON.stringify(rule),
  }));
  const [showLists, setShowLists] = useState(false);
  const [showRepeat, setShowRepeat] = useState(false);
  const selectedList = rows.find(
    (r) => r.kind === "reminders.list" && r.id === details.list && !r.deleted,
  );
  const listLabel = newList
    ? listName.trim() || "New list"
    : selectedList?.kind === "reminders.list"
      ? selectedList.value.name
      : "List";
  const repeatEditable =
    !item || item.series.rule.kind === "once" || scope === "future";
  function field<K extends keyof Details>(k: K, v: Details[K]) {
    set((current) => ({ ...current, [k]: v }));
  }
  function isDirty() {
    return (
      (newList && !!listName.trim()) ||
      (quick && !!text.trim()) ||
      JSON.stringify(details) !== initial.details ||
      JSON.stringify(rule) !== initial.rule
    );
  }
  const leave = useLeaveGuard(isDirty(), "reminder");
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  function close(force = false) {
    const go = () => {
      if (router.canGoBack()) router.back();
      else router.replace("/reminders");
    };
    if (force) leave(go);
    else go();
  }
  async function guarded(fn: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      await fn();
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  async function save() {
    const parsed = detailsSchema.safeParse(details);
    if (!parsed.success) {
      // Save stays on screen while the form scrolls, so show what it needs.
      setTitleError(true);
      scroll.current?.scrollTo({ y: 0, animated: true });
      return;
    }
    const extra: StoredRow[] = [];
    if (newList && listName.trim()) {
      const existing = rows.find(
        (r) =>
          r.kind === "reminders.list" &&
          !r.deleted &&
          r.value.name.toLowerCase() === listName.trim().toLowerCase(),
      );
      const id = existing?.id ?? randomUUID();
      parsed.data.list = id;
      if (!existing)
        extra.push({
          kind: "reminders.list",
          id,
          updated: 0,
          deleted: false,
          value: { name: listName.trim() },
        });
    }
    await saveReminder(parsed.data, ruleSchema.parse(rule), item, scope, extra);
    successFeedback();
    const { date, time } = parsed.data;
    const missed =
      rule.kind === "once" && time && new Date(date + "T" + time).getTime() <= Date.now();
    showToast(
      missed
        ? "Reminder saved. That time has passed, so there will be no alert."
        : "Reminder set for " +
            formatDate(date) +
            (time ? " · " + formatTime(time, timeFormat) : ""),
    );
    close(true);
    // Asking to allow alerts would hide the message, for a reminder with none.
    if (!missed) await requestAlerts();
  }
  if (p.series && !item)
    return (
      <Page narrow title="Reminder unavailable">
        <Btn title="Back to Reminders" onPress={() => close(true)} />
      </Page>
    );
  if (p.action === "snooze" && item)
    return (
      <Page
        narrow
        title="Snooze reminder"
        headerAction={
          <Btn
            title="Close reminder"
            icon="close"
            iconOnly
            onPress={() => close(true)}
          />
        }
      >
        <Panel title={item.details.title}>
          <Row>
            {[5, 10, 15].map((minutes) => (
              <Btn
                key={minutes}
                title={minutes + " minutes"}
                disabled={busy}
                onPress={() =>
                  guarded(async () => {
                    await write([
                      eventRow({
                        ...(item.event ??
                          emptyEvent(item.series.id, item.original)),
                        snooze: Date.now() + minutes * 60000,
                      }),
                    ]);
                    close();
                  })
                }
              />
            ))}
          </Row>
        </Panel>
      </Page>
    );
  return (
    <Page
      compact
      narrow
      fillScroll
      title={item ? "Edit reminder" : "New reminder"}
      headerAction={
        <HeaderControl
          label="Close reminder"
          icon="close"
          onPress={() => close()}
        />
      }
      scrollRef={scroll}
      actions={
        <Btn
          primary
          icon="check"
          title="Save reminder"
          loading={busy}
          disabled={busy}
          onPress={() => guarded(save)}
        />
      }
    >
      <View style={{ gap: spacing.sm }}>
        <View style={styles.detailsBar}>
          <Text style={[typography.label, { color: c.muted }]}>Details</Text>
          <View style={styles.tools}>
            {!item && (
              <Touch
                accessibilityRole="button"
                accessibilityLabel="Quick Add"
                accessibilityState={{ expanded: quick }}
                onPress={() => setQuick(!quick)}
                style={styles.quick}
              >
                <SymbolIcon name="bolt" size={16} color={c.accent} />
                <Text style={[typography.label, { color: c.accent }]}>
                  Quick Add
                </Text>
              </Touch>
            )}
            <Touch
              accessibilityRole="button"
              tooltip
              accessibilityLabel={
                details.star ? "Unstar reminder" : "Star reminder"
              }
              feedback
              accessibilityState={{ selected: details.star }}
              onPress={() => field("star", !details.star)}
              style={styles.star}
            >
              <SymbolIcon
                name={details.star ? "star" : "starOutline"}
                size={20}
                color={details.star ? c.accent : c.muted}
              />
            </Touch>
          </View>
        </View>
        <View
          style={[
            styles.card,
            styles.details,
            { backgroundColor: c.surface },
          ]}
        >
          {quick && (
            <ActionSheet
              title="Quick Add"
              closeLabel="Close quick add"
              onClose={() => setQuick(false)}
            >
              <SheetField
                label="Quick Add"
                placeholder="Pay rent tomorrow at 9 AM"
                value={text}
                onChangeText={setText}
              />
              <Btn
                title="Preview in form"
                icon="arrow"
                disabled={!text.trim()}
                onPress={() => {
                  set((v) => ({ ...v, ...quickAdd(text, selected, today) }));
                  setQuick(false);
                  setTitleError(false);
                }}
              />
            </ActionSheet>
          )}
          <ReminderTitleInput
            accessibilityLabel="Title"
            autoCapitalize="sentences"
            onFocus={() => {
              setTitleFocused(true);
            }}
            onBlur={() => {
              setTitleFocused(false);
            }}
            autoFocus={!item}
            placeholder="Reminder title"
            placeholderTextColor={c.muted}
            value={details.title}
            onChangeText={(value) => {
              field("title", value);
              setTitleError(false);
            }}
            style={{
              color: c.fg,
              ...typography.body,
              backgroundColor: c.surface,
              minHeight: 50,
              paddingVertical: spacing.sm,
              paddingHorizontal: spacing.md,
              borderWidth: 1,
              borderRadius: layout.controlRadius,
              // The border marks focus on native; the outline thickens it on web.
              outlineWidth: titleFocused ? 1 : 0,
              outlineStyle: "solid",
              outlineColor: titleError ? c.danger : c.accent,
              borderColor: titleError
                ? c.danger
                : titleFocused
                  ? c.accent
                  : c.outline,
            }}
          />
          {titleError && (
            <Text accessibilityRole="alert" style={[typography.label, { color: c.danger }]}>
              Give this reminder a title before saving.
            </Text>
          )}
          <View style={styles.tools}>
            <OptionButton
              icon="description"
              title="Note"
              active={note || !!details.note}
              onPress={() => showNote(!note)}
            />
            <OptionButton
              icon="checklist"
              title={listLabel}
              label="Choose list"
              active={showLists || !!details.list || newList}
              onPress={() => setShowLists(!showLists)}
            />
          </View>
          {!!details.note.trim() && (
            <Touch
              accessibilityRole="button"
              accessibilityLabel="Edit note"
              onPress={() => showNote(true)}
            >
              <Text
                numberOfLines={3}
                style={[typography.body, { color: c.muted }]}
              >
                {details.note}
              </Text>
            </Touch>
          )}
          {note && (
            <ActionSheet
              title="Reminder note"
              closeLabel="Close note"
              onClose={() => showNote(false)}
            >
              <SheetField
                label="Note"
                multiline
                placeholder="Add a detail…"
                value={details.note}
                onChangeText={(v) => field("note", v)}
              />
              <Btn title="Done" primary onPress={() => showNote(false)} />
            </ActionSheet>
          )}
          {showLists && (
            <ActionSheet
              title="Choose a list"
              closeLabel="Close lists"
              onClose={() => setShowLists(false)}
            >
              <Row>
                <Btn
                  pill
                  title="No list"
                  selected={!details.list && !newList}
                  onPress={() => {
                    field("list", null);
                    setNewList(false);
                  }}
                />
                {rows.map(
                  (r) =>
                    r.kind === "reminders.list" &&
                    !r.deleted && (
                      <Btn
                        key={r.id}
                        pill
                        title={r.value.name}
                        selected={!newList && details.list === r.id}
                        onPress={() => {
                          field("list", r.id);
                          setNewList(false);
                        }}
                      />
                    ),
                )}
                <Btn
                  pill
                  title="New list"
                  selected={newList}
                  onPress={() => setNewList(!newList)}
                />
              </Row>
              {newList && (
                <SheetField
                  label="New list name"
                  value={listName}
                  onChangeText={setName}
                />
              )}
              <Btn title="Done" primary onPress={() => setShowLists(false)} />
            </ActionSheet>
          )}
        </View>
      </View>
      {item && item.series.rule.kind !== "once" && (
        <>
          <Label small>Apply changes to</Label>
          <Row>
            <Btn
              pill
              title="Just this one"
              selected={scope === "one"}
              onPress={() => scopeSet("one")}
            />
            <Btn
              pill
              title="This and future reminders"
              selected={scope === "future"}
              onPress={() => scopeSet("future")}
            />
          </Row>
        </>
      )}
      <View style={{ gap: spacing.sm }}>
        <Text
          accessibilityRole="header"
          style={[
            typography.subheading,
            { color: c.fg, paddingHorizontal: spacing.xs },
          ]}
        >
          Schedule
        </Text>
        <View
          style={[
            styles.card,
            { backgroundColor: c.surface },
          ]}
        >
          <ScheduleRow first icon="calendar" label="Date">
            <Picker
              compact
              mode="date"
              value={details.date}
              onChange={(v) => field("date", v)}
            />
          </ScheduleRow>
          <ScheduleRow icon="sun" label="All day">
            <ToggleSwitch
              label="All day"
              value={!details.time}
              onValueChange={(allDay) =>
                field("time", allDay ? null : suggestedTime(details.date, new Date()))
              }
            />
          </ScheduleRow>
          {details.time && (
            <Reveal>
              <ScheduleRow icon="clock" label="Time">
                <Picker
                  compact
                  mode="time"
                  value={details.time}
                  onChange={(v) => field("time", v)}
                />
              </ScheduleRow>
            </Reveal>
          )}
          {repeatEditable && (
            <>
              <ScheduleRow icon="repeat" label="Repeat">
                <PickerButton
                  compact
                  title={repeatLabels[rule.kind]}
                  hint="Change repeat schedule"
                  expanded={showRepeat}
                  onPress={() => setShowRepeat(!showRepeat)}
                />
              </ScheduleRow>
              {showRepeat && (
                <ActionSheet
                  title="Repeat schedule"
                  closeLabel="Close repeat schedule"
                  onClose={() => setShowRepeat(false)}
                >
                  <RepeatFields
                    rule={rule}
                    date={details.date}
                    onChange={setRule}
                  />
                  <Btn
                    title="Done"
                    primary
                    onPress={() => setShowRepeat(false)}
                  />
                </ActionSheet>
              )}
            </>
          )}
        </View>
      </View>
      {item && (
        <FormActions>
          <Btn
            icon="delete"
            danger
            quiet
            title="Delete reminder"
            disabled={busy}
            onPress={() =>
              void confirm({
                tone: "danger",
                icon: "delete",
                title:
                  scope === "future"
                    ? "Delete this and future reminders?"
                    : "Delete this reminder?",
                description:
                  scope === "future"
                    ? "Every occurrence from this date forward will be removed. This cannot be undone."
                    : "This occurrence will be removed. This cannot be undone.",
                details: [
                  { label: "Reminder", value: item.details.title },
                  {
                    label: "Date",
                    value:
                      formatDate(item.details.date) +
                      (item.details.time
                        ? " · " + formatTime(item.details.time, timeFormat)
                        : " · All day"),
                  },
                  {
                    label: "Repeats",
                    value: repeatLabels[item.series.rule.kind],
                  },
                  ...(scope === "future"
                    ? [
                        {
                          label: "Applies to",
                          value: "This and all future reminders",
                        },
                      ]
                    : []),
                ],
                confirmLabel:
                  scope === "future"
                    ? "Delete future reminders"
                    : "Delete reminder",
                cancelLabel: "Keep reminder",
                onConfirm: async () => {
                  await remove(item, scope);
                  close(true);
                },
              })
            }
          />
        </FormActions>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  detailsBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    paddingStart: spacing.xs,
  },
  tools: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  quick: { flexDirection: "row", minHeight: 44, gap: 4, alignItems: "center" },
  star: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  card: { borderCurve: "continuous", borderRadius: layout.radius, overflow: "hidden" },
  details: { padding: spacing.lg, gap: spacing.md },
});
