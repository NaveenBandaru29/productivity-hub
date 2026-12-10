import { useKeyboardField } from "../hub/keyboard-scroll";
import { Reveal } from "../hub/motion";
import { RepeatFields, repeatLabels } from "./repeat-fields";
import { quickAdd } from "./quick-add";
import React, { useRef, useState } from "react";
import { StyleSheet, TextInput, View, Text } from "react-native";
import { randomUUID } from "expo-crypto";
import { router, useLocalSearchParams } from "expo-router";
import { useHub, useTimeFormat, write } from "../hub/storage";
import { selectReminders, eventRow } from "./records";
import type { Row as StoredRow } from "../hub/backup";
import { requestAlerts } from "../hub/notifications";
import { Page, Panel, Field, Btn, IconTile, Row, Label, useColors } from "../hub/ui";
import { usePopup } from "../hub/popup";
import { formatDate } from "../hub/format-date";
import { formatTime } from "../hub/format-time";
import type { IconName } from "../hub/icons";
import { spacing, typography } from "../hub/design";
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
  const { ref: fieldRef, reveal, blur } = useKeyboardField<React.ComponentRef<typeof TextInput>>();
  return (
    <TextInput
      {...props}
      ref={fieldRef}
      onFocus={event => { reveal(); props.onFocus?.(event); }}
      onBlur={event => { blur(); props.onBlur?.(event); }}
    />
  );
}

function ScheduleRow({
  icon,
  label,
  children,
}: {
  icon: IconName;
  label: string;
  children: React.ReactNode;
}) {
  const c = useColors();
  return (
    <View
              style={{
        flexDirection: "row",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 8,
        minHeight: 54,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
        <IconTile icon={icon} size={32} />
        <Text style={{ color: c.fg, ...typography.bodyStrong }}>
          {label}
        </Text>
      </View>
      {children}
    </View>
  );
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
  const [note, showNote] = useState(!!details.note),
    [listName, setName] = useState(""),
    [newList, setNewList] = useState(false);
  const [busy, setBusy] = useState(false),
    lock = useRef(false);
  const c = useColors();
  const timeFormat = useTimeFormat();
  const { confirm } = usePopup();
  const initial = useRef({
    details: JSON.stringify(details),
    rule: JSON.stringify(rule),
  });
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
      JSON.stringify(details) !== initial.current.details ||
      JSON.stringify(rule) !== initial.current.rule
    );
  }
  function close(force = false) {
    if (!force && isDirty()) {
      void confirm({
        tone: "warning",
        icon: "warning",
        title: "Discard these changes?",
        description:
          "This reminder was not saved. Your edits will be lost and the original will stay as it was.",
        details: [
          {
            label: "Reminder",
            value: details.title.trim() || "Untitled reminder",
          },
          { label: "Date", value: formatDate(details.date) },
        ],
        confirmLabel: "Discard changes",
        cancelLabel: "Keep editing",
        destructive: true,
        onConfirm: () => close(true),
      });
      return;
    }
    if (router.canGoBack()) router.back();
    else router.replace("/reminders");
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
      setTitleError(true);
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
    close(true);
    await requestAlerts();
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
      narrow
      eyebrow={item ? "Reminders · Edit" : "Reminders · New"}
      title={item ? "Edit reminder" : "New reminder"}
      headerAction={
        <Btn title="Close reminder" icon="close" iconOnly onPress={close} />
      }
    >
      <Panel plain>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: spacing.sm }}>
          <Label small>Details</Label>
          <Row>
            {!item && (
              <Btn
                icon="quick"
                quiet
                title="Quick Add"
                selected={quick}
                onPress={() => setQuick(!quick)}
              />
            )}
            <Btn
              icon="star"
              quiet
              iconOnly
              title={details.star ? "Unstar reminder" : "Star reminder"}
              selected={details.star}
              onPress={() => field("star", !details.star)}
            />
          </Row>
        </View>
        {quick && (
          <Reveal style={{ gap: 8 }}>
            <Field
              autoFocus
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
          </Reveal>
        )}
        <ReminderTitleInput
          accessibilityLabel="Title"
          autoCapitalize="sentences"
          onFocus={() => { setTitleFocused(true); }}
          onBlur={() => { setTitleFocused(false); }}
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
            ...typography.section,
            minHeight: 50,
            paddingVertical: 8,
            paddingHorizontal: 2,
            borderBottomWidth: 1,
            outlineWidth: titleFocused ? 2 : 0,
            outlineOffset: 2,
            outlineStyle: "solid",
            outlineColor: titleError ? c.danger : c.accent,
            borderColor: titleError
              ? c.danger
              : titleFocused
                ? c.accent
                : c.border,
          }}
        />
        {titleError && (
          <Text accessibilityRole="alert" style={{ color: c.danger }}>
            Give this reminder a title before saving.
          </Text>
        )}
        <Row>
          <Btn
            icon="note"
            title="Note"
            selected={note}
            onPress={() => showNote(!note)}
          />
          <Btn
            icon="list"
            title={listLabel}
            hint="Choose list"
            selected={showLists || !!details.list || newList}
            onPress={() => setShowLists(!showLists)}
          />
        </Row>
        {note && (
          <Reveal>
            <Field
              label="Note"
              multiline
              placeholder="Add a detail…"
              value={details.note}
              onChangeText={(v) => field("note", v)}
            />
          </Reveal>
        )}
        {showLists && (
          <Reveal style={{ gap: 8 }}>
            <Row>
              <Btn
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
                title="New list"
                selected={newList}
                onPress={() => setNewList(!newList)}
              />
            </Row>
            {newList && (
              <Field
                label="New list name"
                value={listName}
                onChangeText={setName}
              />
            )}
          </Reveal>
        )}
      </Panel>
      {item && item.series.rule.kind !== "once" && (
        <>
          <Label small>Apply changes to</Label>
          <Row>
            <Btn
              title="Just this one"
              selected={scope === "one"}
              onPress={() => scopeSet("one")}
            />
            <Btn
              title="This and future reminders"
              selected={scope === "future"}
              onPress={() => scopeSet("future")}
            />
          </Row>
        </>
      )}
      <Panel title="Schedule">
        <ScheduleRow icon="calendar" label="Date">
          <Picker
            mode="date"
            value={details.date}
            onChange={(v) => field("date", v)}
          />
        </ScheduleRow>
        <View
          style={{ height: StyleSheet.hairlineWidth, backgroundColor: c.border }}
        />
        <ScheduleRow icon="light" label="All day">
          <ToggleSwitch
            label="All day"
            value={!details.time}
            onValueChange={(allDay) => field("time", allDay ? null : "09:00")}
          />
        </ScheduleRow>
        {details.time && (
          <Reveal>
            <ScheduleRow icon="time" label="Time">
              <Picker
                mode="time"
                value={details.time}
                onChange={(v) => field("time", v)}
              />
            </ScheduleRow>
          </Reveal>
        )}
        {repeatEditable && (
          <>
            <View
          style={{ height: StyleSheet.hairlineWidth, backgroundColor: c.border }}
        />
            <ScheduleRow icon="repeat" label="Repeat">
              <Btn
                title={repeatLabels[rule.kind]}
                hint="Change repeat schedule"
                icon={showRepeat ? "up" : "down"}
                onPress={() => setShowRepeat(!showRepeat)}
              />
            </ScheduleRow>
            {showRepeat && (
              <Reveal style={{ gap: 8 }}>
                <RepeatFields
                  rule={rule}
                  date={details.date}
                  onChange={setRule}
                />
              </Reveal>
            )}
          </>
        )}
      </Panel>
      <Btn
        primary
        icon="check"
        title={busy ? "Saving…" : "Save reminder"}
        disabled={busy}
        onPress={() => guarded(save)}
      />
      {item && (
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
      )}
    </Page>
  );
}
