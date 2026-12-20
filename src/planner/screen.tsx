import { ActionSheet } from "../hub/action-sheet";
import React, { useMemo, useState } from "react";
import { Platform, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { mixColor } from "../hub/accent";
import { fonts, layout, spacing, typography } from "../hub/design";
import { formatDate } from "../hub/format-date";
import { formatTime } from "../hub/format-time";
import { Reveal, Touch } from "../hub/motion";
import { settings, useHub, useTimeFormat } from "../hub/storage";
import { SymbolIcon, type SymbolName } from "../hub/symbols";
import { Btn, EmptyState, Field, GroupLabel, Add, Page, Panel, Row, run, useColors, useNow } from "../hub/ui";
import { CalendarDates } from "../reminders/calendar-dates";
import { TaskCheck } from "../reminders/check";
import { dateSchema, dayKey, localDay, shiftDay } from "../reminders/model";
import { HeaderControl } from "../reminders/reminder-controls";
import { toggle as toggleReminder } from "../reminders/actions";
import { WeekChart } from "../reminders/week-chart";
import { toggleTask } from "../todo/actions";
import { groupTasks, selectTodo } from "../todo/model";
import { openTask } from "../todo/screen";
import { quickAddEvent, saveDayNote, setPriority } from "./actions";
import {
  agendaFor,
  calendarGrid,
  duration,
  formatDuration,
  markedDays,
  pageFrom,
  plannedWeek,
  selectPlanner,
  upcomingToday,
  type Entry,
} from "./model";

export function openEvent(params: { id?: string; date?: string } = {}) {
  router.push({ pathname: "/event", params });
}

function openEntry(entry: Entry) {
  switch (entry.kind) {
    case "event":
      return openEvent({ id: entry.row.id });
    case "reminder":
      return router.push({
        pathname: "/edit",
        params: { series: entry.item.series.id, original: entry.item.original },
      });
    case "task":
      return openTask({ id: entry.row.id });
    case "focus":
      return router.push("/pomodoro");
  }
}

const kindLabels: Record<Entry["kind"], string> = {
  event: "Event",
  reminder: "Reminder",
  task: "Task",
  focus: "Focus",
};
const kindIcons: Record<"event" | "focus", SymbolName> = { event: "calendar", focus: "timer" };

function Card({ children }: { children: React.ReactNode }) {
  const c = useColors();
  return (
    <View style={[styles.card, { borderColor: c.border, backgroundColor: c.surface }]}>{children}</View>
  );
}

function Meta({ icon, text, color }: { icon: SymbolName; text: string; color: string }) {
  return (
    <View style={styles.meta}>
      <SymbolIcon name={icon} size={13} color={color} />
      <Text style={[typography.caption, { fontSize: 12, color }]}>{text}</Text>
    </View>
  );
}

function entryDetails(entry: Entry, format: ReturnType<typeof useTimeFormat>) {
  const time =
    entry.time === null
      ? "All day"
      : formatTime(entry.time, format) + (entry.end ? " – " + formatTime(entry.end, format) : "");
  switch (entry.kind) {
    case "event": {
      const minutes = duration(entry.row.value);
      return { time, label: "Event" + (minutes ? " · " + formatDuration(minutes) : "") };
    }
    case "focus":
      return { time, label: "Focus · " + entry.row.value.minutes + " min" };
    case "reminder":
    case "task":
      return { time, label: kindLabels[entry.kind] + (entry.overdue ? " · Overdue" : "") };
  }
}

/** One day's entries, with a time column and the source of each one. */
export function AgendaList({ entries, compact = false }: { entries: Entry[]; compact?: boolean }) {
  const c = useColors();
  const format = useTimeFormat();
  return (
    <View>
      {entries.map((entry, index) => {
        const { time, label } = entryDetails(entry, format);
        const done = (entry.kind === "reminder" || entry.kind === "task") && entry.done;
        const overdue = (entry.kind === "reminder" || entry.kind === "task") && entry.overdue;
        const note = entry.kind === "event" ? entry.row.value.note : "";
        return (
          <Reveal
            key={entry.key}
            style={[
              styles.row,
              {
                borderTopWidth: index > 0 ? 1 : 0,
                borderColor: c.divider,
                backgroundColor: done && !compact ? mixColor(c.surface, c.wash, 0.5) : "transparent",
              },
            ]}
          >
            {entry.kind === "reminder" || entry.kind === "task" ? (
              <TaskCheck
                compact
                checked={entry.done}
                label={entry.title}
                onPress={() =>
                  entry.kind === "reminder" ? toggleReminder(entry.item) : toggleTask(entry.row.id)
                }
              />
            ) : (
              <View style={styles.marker} pointerEvents="none">
                <View
                  style={[
                    styles.bar,
                    { backgroundColor: entry.kind === "event" ? c.accent : c.success },
                  ]}
                />
                <SymbolIcon name={kindIcons[entry.kind]} size={16} color={c.muted} />
              </View>
            )}
            <Touch
              accessibilityRole="button"
              accessibilityLabel={
                (entry.kind === "focus" ? "Open Pomodoro, " : "Edit ") + entry.title + ", " + time
              }
              onPress={() => openEntry(entry)}
              style={styles.body}
            >
              <Text
                maxFontSizeMultiplier={1.5}
                style={[typography.caption, styles.time, { color: overdue ? c.danger : c.muted }]}
              >
                {time}
              </Text>
              <Text
                style={{
                  ...typography.button,
                  fontFamily: done ? fonts.regular : fonts.semibold,
                  color: done ? c.muted : c.fg,
                  textDecorationLine: done ? "line-through" : "none",
                }}
              >
                {entry.title}
              </Text>
              <View style={styles.metaRow}>
                <Meta
                  icon={entry.kind === "focus" ? "timer" : entry.kind === "task" ? "check" : entry.kind === "reminder" ? "bell" : "calendar"}
                  text={label}
                  color={overdue ? c.danger : c.muted}
                />
                {entry.kind === "event" && entry.clash && (
                  <Meta icon="bolt" text="Overlaps another event" color={c.danger} />
                )}
              </View>
              {!!note && !compact && (
                <Text numberOfLines={1} style={[typography.caption, { color: c.muted }]}>
                  {note}
                </Text>
              )}
            </Touch>
            <View pointerEvents="none">
              <SymbolIcon name="next" size={18} color={c.muted} />
            </View>
          </Reveal>
        );
      })}
    </View>
  );
}

/** The day's top three To-do tasks and a free note, kept per date. */
function DayPlanPanel({ date, today }: { date: string; today: string }) {
  const c = useColors();
  const rows = useHub((s) => s.rows);
  const plan = useMemo(() => selectPlanner(rows).day(date), [rows, date]);
  const { tasks } = useMemo(() => selectTodo(rows), [rows]);
  const [choosing, setChoosing] = useState(false);
  const [note, setNote] = useState(plan.note);
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const chosen = plan.top.flatMap((id) => byId.get(id) ?? []);
  const candidates = useMemo(() => {
    const groups = groupTasks(tasks, today);
    const open = [...groups.overdue, ...groups.today, ...groups.upcoming, ...groups.someday].filter(
      (t) => !plan.top.includes(t.id),
    );
    // Tasks due on the planned date come first.
    return [...open.filter((t) => t.value.due === date), ...open.filter((t) => t.value.due !== date)];
  }, [tasks, today, date, plan.top]);
  const full = chosen.length >= 3;
  return (
    <Panel title="Daily plan">
      <View style={{ gap: spacing.xs }}>
        <Text style={[typography.label, { color: c.muted }]}>
          {"Top priorities · " + chosen.length + " of 3"}
        </Text>
        {chosen.length === 0 && (
          <Text style={[typography.body, { color: c.muted }]}>
            Pick up to three To-do tasks that would make this day a good one.
          </Text>
        )}
        {chosen.map((task) => {
          const done = task.value.completed !== null;
          return (
            <Reveal key={task.id} style={styles.priority}>
              <TaskCheck compact checked={done} label={task.value.title} onPress={() => toggleTask(task.id)} />
              <Text
                style={[
                  typography.body,
                  {
                    flex: 1,
                    color: done ? c.muted : c.fg,
                    textDecorationLine: done ? "line-through" : "none",
                  },
                ]}
              >
                {task.value.title}
              </Text>
              <Btn
                title={"Remove " + task.value.title + " from priorities"}
                icon="close"
                iconOnly
                quiet
                onPress={() => setPriority(date, task.id, false)}
              />
            </Reveal>
          );
        })}
      </View>
      {!full && (
        <Row>
          <Btn
            quiet
            icon="plus"
            title="Choose a priority"
            expanded={choosing}
            onPress={() => setChoosing(!choosing)}
          />
        </Row>
      )}
      {choosing && !full && (
        <ActionSheet title="Choose a priority" closeLabel="Close priorities" onClose={() => setChoosing(false)}>
          <View role="group" accessibilityLabel="Open tasks" style={{ gap: spacing.xs }}>
            {candidates.length === 0 ? (
              <>
                <Text style={[typography.body, { color: c.muted }]}>No open tasks to choose from.</Text>
                <Row>
                  <Btn title="New task" icon="plus" onPress={() => { setChoosing(false); openTask({ due: date }); }} />
                </Row>
              </>
            ) : (
              candidates.map((task) => (
                <Touch
                  key={task.id}
                  accessibilityRole="button"
                  accessibilityLabel={task.value.title}
                  accessibilityHint="Adds it to the day's priorities"
                  onPress={() =>
                    run(async () => {
                      await setPriority(date, task.id, true);
                      if (chosen.length + 1 >= 3) setChoosing(false);
                    })
                  }
                  style={[styles.candidate, { borderColor: c.divider }]}
                >
                  <SymbolIcon name="add" size={18} color={c.accent} />
                  <Text style={[typography.body, { color: c.fg, flex: 1 }]}>{task.value.title}</Text>
                  {task.value.due && (
                    <Text style={[typography.caption, { color: task.value.due < today ? c.danger : c.muted }]}>
                      {task.value.due === today ? "Today" : formatDate(task.value.due)}
                    </Text>
                  )}
                </Touch>
              ))
            )}
          </View>
          <Btn title="Done" onPress={() => setChoosing(false)} />
        </ActionSheet>
      )}
      <Field
        label="Notes for the day"
        value={note}
        onChangeText={setNote}
        placeholder="Plans, reflections or anything to remember"
        maxLength={2000}
        multiline
      />
      {note !== plan.note && (
        <Reveal>
          <Row>
            <Btn title="Save note" primary onPress={() => saveDayNote(date, note)} />
            <Btn title="Discard" quiet onPress={() => setNote(plan.note)} />
          </Row>
        </Reveal>
      )}
    </Panel>
  );
}

export function PlannerScreen() {
  const c = useColors();
  const now = useNow();
  const today = dayKey(now);
  const rows = useHub((s) => s.rows);
  const params = useLocalSearchParams<{ date?: string }>();
  const { width, fontScale } = useWindowDimensions();
  const wide = width / fontScale >= layout.tablet;
  const [selected, select] = useState(() =>
    params.date && dateSchema.safeParse(params.date).success ? params.date : today,
  );
  const [month, setMonth] = useState(false);
  const [text, setText] = useState("");
  const { start, days } = calendarGrid(selected, month);
  const marked = useMemo(() => markedDays(rows, start, days), [rows, start, days]);
  const agenda = useMemo(
    () => agendaFor(rows, selected, today, now, settings(rows).morning),
    [rows, selected, today, now],
  );
  const monthLabel = localDay(selected).toLocaleDateString(undefined, { month: "long", year: "numeric" });
  const count = agenda.allDay.length + agenda.timed.length;
  const summary = [
    agenda.events.length && agenda.events.length + (agenda.events.length === 1 ? " event" : " events"),
    agenda.planned && formatDuration(agenda.planned) + " planned",
    count - agenda.events.length && count - agenda.events.length + " from your other apps",
  ]
    .filter(Boolean)
    .join(" · ");

  async function add() {
    const clean = text.trim();
    if (!clean) return;
    setText("");
    try {
      const { date } = await quickAddEvent(clean, selected, today);
      select(date);
    } catch (e) {
      setText((typed) => typed || clean);
      throw e;
    }
  }

  const calendar = (
    <View style={styles.section}>
      <View style={styles.toolbar}>
        <View style={styles.paging}>
          <Touch
            accessibilityRole="button"
            tooltip
            accessibilityLabel={month ? "Previous month" : "Previous week"}
            onPress={() => select(pageFrom(selected, month, -1))}
            style={styles.arrow}
          >
            <SymbolIcon name="previous" size={18} color={c.muted} />
          </Touch>
          <Text maxFontSizeMultiplier={1.5} style={[typography.subheading, { color: c.fg, flexShrink: 1 }]}>
            {monthLabel}
          </Text>
          <Touch
            accessibilityRole="button"
            tooltip
            accessibilityLabel={month ? "Next month" : "Next week"}
            onPress={() => select(pageFrom(selected, month, 1))}
            style={styles.arrow}
          >
            <SymbolIcon name="next" size={18} color={c.muted} />
          </Touch>
        </View>
        <Btn pill title="Today" selected={selected === today} onPress={() => select(today)} />
      </View>
      <CalendarDates
        start={start}
        days={days}
        month={month}
        selected={selected}
        today={today}
        marked={marked}
        markLabel="Has plans"
        onSelect={select}
        onPage={(n) => select(pageFrom(selected, month, n))}
      />
    </View>
  );

  const agendaPane = (
    <View style={styles.section}>
      <View style={styles.dayHead}>
        <Text accessibilityRole="header" style={[typography.subheading, { color: c.fg }]}>
          {(selected === today ? "Today · " : selected === shiftDay(today, 1) ? "Tomorrow · " : "") +
            formatDate(selected)}
        </Text>
        <Text style={[typography.caption, { color: c.muted }]}>{summary || "Nothing planned"}</Text>
      </View>
      <View style={styles.quick}>
        <View style={{ flex: 1 }}>
          <Field
            label="Quick add event"
            hideLabel
            placeholder="Lunch with Sam at 1 pm"
            value={text}
            onChangeText={setText}
            maxLength={200}
            returnKeyType="done"
            {...(Platform.OS === "web" ? { blurOnSubmit: false } : { submitBehavior: "submit" as const })}
            onSubmitEditing={() => run(add)}
          />
        </View>
        <Btn title="Add" primary disabled={!text.trim()} onPress={add} />
      </View>
      {count === 0 ? (
        <Card>
          <EmptyState
            compact
            icon="calendar"
            title="A clear day"
            description="Type an event above, such as “Gym tomorrow at 7 am”, or tap Add event to plan a block of time."
          />
        </Card>
      ) : (
        <>
          {agenda.allDay.length > 0 && (
            <View style={styles.section}>
              <GroupLabel>{"All day · " + agenda.allDay.length}</GroupLabel>
              <Card>
                <AgendaList entries={agenda.allDay} />
              </Card>
            </View>
          )}
          {agenda.timed.length > 0 && (
            <View style={styles.section}>
              <GroupLabel>{"Schedule · " + agenda.timed.length}</GroupLabel>
              <Card>
                <AgendaList entries={agenda.timed} />
              </Card>
            </View>
          )}
        </>
      )}
    </View>
  );

  return (
    <Page
      compact
      title="Calendar"
      eyebrow={month ? "Month view" : "Week view"}
      onBack={() => (router.canGoBack() ? router.back() : router.replace("/apps"))}
      headerAction={
        <HeaderControl
          icon={month ? "listView" : "gridView"}
          label={month ? "Show week view" : "Show month view"}
          expanded={month}
          onPress={() => setMonth(!month)}
        />
      }
      footer={<Add label="Add event" onPress={() => openEvent({ date: selected })} />}
    >
      {wide ? (
        <View style={styles.wide}>
          <View style={styles.pane}>
            {calendar}
            <DayPlanPanel key={selected} date={selected} today={today} />
          </View>
          <View style={styles.pane}>{agendaPane}</View>
        </View>
      ) : (
        <>
          {calendar}
          {agendaPane}
          <DayPlanPanel key={selected} date={selected} today={today} />
        </>
      )}
    </Page>
  );
}

export function PlannerWidget() {
  const c = useColors();
  const now = useNow();
  const today = dayKey(now);
  const rows = useHub((s) => s.rows);
  const next = useMemo(() => upcomingToday(rows, today, now), [rows, today, now]);
  const agenda = useMemo(
    () => agendaFor(rows, today, today, now, settings(rows).morning),
    [rows, today, now],
  );
  const plan = useMemo(() => selectPlanner(rows).day(today), [rows, today]);
  const left = next.length;
  const entries = agenda.timed.filter((e) => e.kind === "event" && next.some((n) => n.id === e.row.id));
  return (
    <View style={{ gap: spacing.sm }}>
      <View style={styles.widgetHead}>
        <Text style={[typography.eyebrow, { color: c.muted }]}>CALENDAR</Text>
        <Touch
          accessibilityRole="button"
          accessibilityLabel="Open Calendar"
          onPress={() => router.push("/calendar")}
          hitSlop={{ top: 12, bottom: 8, left: 8, right: 4 }}
        >
          <Text style={[typography.label, { color: c.accent }]}>See all</Text>
        </Touch>
      </View>
      <Card>
        <View style={[styles.widgetTitle, { borderColor: c.divider }]}>
          <Text accessibilityRole="header" style={[typography.subheading, { color: c.fg }]}>
            {"Today's plan"}
          </Text>
          <View style={[styles.pill, { backgroundColor: c.wash }]}>
            <Text style={[typography.label, { color: c.muted }]}>
              {left === 1 ? "1 event left" : left + " events left"}
            </Text>
          </View>
        </View>
        {plan.top.length > 0 && (
          <View style={[styles.widgetNote, { borderColor: c.divider }]}>
            <Text style={[typography.caption, { color: c.muted }]}>
              {"Priorities: " +
                plan.top.length +
                " · " +
                selectTodo(rows).tasks.filter((t) => plan.top.includes(t.id) && t.value.completed !== null)
                  .length +
                " done"}
            </Text>
          </View>
        )}
        {entries.length ? (
          <AgendaList entries={entries.slice(0, 4)} compact />
        ) : (
          <View style={{ padding: spacing.lg, gap: spacing.sm }}>
            <Text style={[typography.body, { color: c.muted }]}>No more events today.</Text>
            <Btn title="Add event" icon="plus" onPress={() => openEvent({ date: today })} />
          </View>
        )}
      </Card>
    </View>
  );
}

export function PlannerInsights() {
  const today = dayKey(useNow());
  const rows = useHub((s) => s.rows);
  const week = useMemo(() => plannedWeek(rows, today), [rows, today]);
  return (
    <WeekChart
      days={week.days}
      total={week.total}
      title="Planned events"
      noun="events planned"
      overall="events planned overall"
      open={{ label: "Open Calendar", href: "/calendar" }}
    />
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  wide: { flexDirection: "row", alignItems: "flex-start", gap: spacing.xl },
  pane: { flex: 1, minWidth: 0, gap: spacing.lg },
  toolbar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  paging: { flexDirection: "row", alignItems: "center", flexShrink: 1 },
  arrow: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  dayHead: { gap: 2, paddingHorizontal: spacing.xs },
  quick: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  card: { borderWidth: 1, borderRadius: layout.radius, overflow: "hidden" },
  row: {
    paddingStart: 4,
    paddingEnd: spacing.lg,
    minHeight: 61,
    flexDirection: "row",
    alignItems: "center",
  },
  marker: { width: 44, alignSelf: "stretch", alignItems: "center", justifyContent: "center", gap: 6 },
  bar: { width: 3, flex: 1, maxHeight: 22, borderRadius: 2 },
  body: { flex: 1, minWidth: 0, paddingVertical: spacing.md, gap: 2 },
  time: { fontFamily: fonts.mono },
  metaRow: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", columnGap: 10, rowGap: 4 },
  meta: { flexDirection: "row", alignItems: "center", gap: 4 },
  priority: { flexDirection: "row", alignItems: "center", gap: spacing.xs, marginStart: -10 },
  candidate: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    minHeight: 48,
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
  },
  widgetHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.xs,
  },
  widgetTitle: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
    flexWrap: "wrap",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
  },
  widgetNote: { paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, borderBottomWidth: 1 },
  pill: { paddingHorizontal: spacing.sm, paddingVertical: 2, borderRadius: 999 },
});
