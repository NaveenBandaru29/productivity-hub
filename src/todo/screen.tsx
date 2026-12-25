import React, { useMemo, useState } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { fonts, layout, spacing, typography } from "../hub/design";
import { formatDate } from "../hub/format-date";
import { mixColor } from "../hub/accent";
import { ActionSheet, SheetField } from "../hub/action-sheet";
import { SceneArt } from "../hub/illustrations";
import { Reveal, Touch } from "../hub/motion";
import { successFeedback } from "../hub/haptics";
import { showToast } from "../hub/toast-store";
import { usePopup } from "../hub/popup";
import { useHub } from "../hub/storage";
import { SymbolIcon } from "../hub/symbols";
import {
  Add,
  Btn,
  ChipRow,
  EmptyState,
  Field,
  GroupLabel,
  Page,
  Row,
  WidgetHeading,
  run,
  useColors,
  useNow,
} from "../hub/ui";
import { TaskCheck } from "../reminders/check";
import { dayKey, shiftDay } from "../reminders/model";
import { HeaderControl } from "../reminders/reminder-controls";
import { WeekChart } from "../reminders/week-chart";
import {
  addList,
  clearCompleted,
  deleteList,
  quickAddTask,
  reopenTask, toggleTask,
} from "./actions";
import {
  completionWeek,
  dueNow,
  groupTasks,
  groupTitles,
  priorityLabels,
  selectTodo,
  subtaskProgress,
  type Group,
  type ListFilter,
  type ListRow,
  type TaskRow,
} from "./model";

export function openTask(params: { id?: string; list?: string; due?: string } = {}) {
  router.push({ pathname: "/task", params });
}

function dueLabel(due: string, today: string) {
  if (due === today) return "Today";
  if (due === shiftDay(today, 1)) return "Tomorrow";
  if (due === shiftDay(today, -1)) return "Yesterday";
  return formatDate(due);
}

function Meta({ icon, text, color }: { icon: Parameters<typeof SymbolIcon>[0]["name"]; text: string; color: string }) {
  return (
    <View style={styles.meta}>
      <SymbolIcon name={icon} size={13} color={color} />
      <Text style={[typography.caption, { fontSize: 12, color, flexShrink: 1 }]}>{text}</Text>
    </View>
  );
}

/** Finishing a task moves it out of sight, so say so and offer the way back. */
async function check(task: TaskRow) {
  await toggleTask(task.id);
  if (task.value.completed !== null) return;
  successFeedback();
  showToast("Task completed", {
    label: "Undo",
    onPress: () => reopenTask(task.id),
  });
}

/** Tasks drawn at a time in each group, so a very long list still opens quickly. */
const pageSize = 30;

export function TaskList({
  tasks,
  today,
  lists,
  compact = false,
}: {
  tasks: TaskRow[];
  today: string;
  lists?: ListRow[];
  compact?: boolean;
}) {
  const c = useColors();
  const names = new Map(lists?.map((l) => [l.id, l.value.name]));
  return (
    <View>
      {tasks.map((task, index) => {
        const { value } = task;
        const done = value.completed !== null;
        const overdue = !done && !!value.due && value.due < today;
        const steps = subtaskProgress(value);
        const priorityColor =
          value.priority === "high" ? c.danger : value.priority === "medium" ? c.accent : c.muted;
        const list = value.list ? names.get(value.list) : undefined;
        return (
          <Reveal
            key={task.id}
            style={[
              styles.row,
              {
                borderTopWidth: index > 0 ? 1 : 0,
                borderColor: c.divider,
                backgroundColor:
                  done && !compact ? mixColor(c.surface, c.wash, 0.5) : "transparent",
              },
            ]}
          >
            <TaskCheck
              compact
              checked={done}
              label={value.title}
              onPress={() => check(task)}
            />
            <Touch
              accessibilityRole="button"
              accessibilityLabel={"Edit " + value.title}
              onPress={() => openTask({ id: task.id })}
              style={styles.body}
            >
              <Text
                style={{
                  ...typography.button,
                  fontFamily: done ? fonts.regular : fonts.semibold,
                  color: done ? c.muted : c.fg,
                  textDecorationLine: done ? "line-through" : "none",
                }}
              >
                {value.title}
              </Text>
              {(value.due || value.priority !== "none" || steps.total > 0 || list) && (
                <View style={styles.metaRow}>
                  {value.due && (
                    <Meta
                      icon="calendar"
                      text={(overdue ? "Overdue · " : "") + dueLabel(value.due, today)}
                      color={overdue ? c.danger : c.muted}
                    />
                  )}
                  {value.priority !== "none" && !done && (
                    <Meta icon="bolt" text={priorityLabels[value.priority]} color={priorityColor} />
                  )}
                  {steps.total > 0 && (
                    <Meta icon="checklist" text={steps.done + "/" + steps.total} color={c.muted} />
                  )}
                  {list && <Meta icon="listView" text={list} color={c.muted} />}
                </View>
              )}
              {!!value.note && !compact && (
                <Text numberOfLines={1} style={[typography.caption, { color: c.muted }]}>
                  {value.note}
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

/** A task group that draws a page at a time. */
function LongTaskList({ tasks, ...rest }: { tasks: TaskRow[]; today: string; lists?: ListRow[] }) {
  const [shown, setShown] = useState(pageSize);
  return (
    <>
      <TaskList tasks={tasks.slice(0, shown)} {...rest} />
      {tasks.length > shown && (
        <Btn
          quiet
          title={"Show more · " + (tasks.length - shown)}
          icon="down"
          onPress={() => setShown(shown + pageSize)}
        />
      )}
    </>
  );
}

function Card({ children }: { children: React.ReactNode }) {
  const c = useColors();
  return (
    <View style={[styles.card, { backgroundColor: c.surface }]}>
      {children}
    </View>
  );
}

function ListManager({
  lists,
  onRemoved,
  onClose,
}: {
  lists: ListRow[];
  onRemoved: (id: string) => void;
  onClose: () => void;
}) {
  const c = useColors();
  const { confirm } = usePopup();
  const [name, setName] = useState("");
  const clean = name.trim();
  async function create() {
    if (!clean) return;
    setName("");
    try {
      await addList(clean);
    } catch (e) {
      setName((typed) => typed || clean);
      throw e;
    }
  }
  return (
    <ActionSheet
      title="Lists"
      subtitle={lists.length ? lists.length + (lists.length === 1 ? " list" : " lists") : "Group tasks by project or place"}
      closeLabel="Close lists"
      onClose={onClose}
    >
      {lists.map((list) => (
        <Reveal key={list.id} style={styles.listRow}>
          <SymbolIcon name="listView" size={16} color={c.muted} />
          <Text style={[typography.body, { color: c.fg, flex: 1 }]}>{list.value.name}</Text>
          <Btn
            title={"Delete list " + list.value.name}
            icon="delete"
            iconOnly
            quiet
            onPress={() =>
              void confirm({
                tone: "danger",
                icon: "delete",
                title: "Delete this list?",
                description: "Its tasks stay in your Inbox.",
                details: [{ label: "List", value: list.value.name }],
                confirmLabel: "Delete list",
                destructive: true,
                onConfirm: async () => {
                  await deleteList(list.id);
                  onRemoved(list.id);
                },
              })
            }
          />
        </Reveal>
      ))}
      <SheetField
        label="New list name"
        value={name}
        onChangeText={setName}
        maxLength={60}
        returnKeyType="done"
        onSubmitEditing={() => run(create)}
      />
      <Row>
        <Btn title="Add list" icon="plus" disabled={!clean} onPress={create} />
      </Row>
    </ActionSheet>
  );
}

export function TodoScreen() {
  const c = useColors();
  const today = dayKey(useNow());
  const rows = useHub((s) => s.rows);
  const { confirm } = usePopup();
  const { tasks, lists } = useMemo(() => selectTodo(rows), [rows]);
  const [filter, setFilter] = useState<ListFilter>("all");
  const [managing, setManaging] = useState(false);
  const [showDone, setShowDone] = useState(false);
  const [title, setTitle] = useState("");
  const active = filter === "all" || filter === "inbox" || lists.some((l) => l.id === filter) ? filter : "all";
  const groups = useMemo(() => groupTasks(tasks, today, active), [tasks, today, active]);
  const listId = active === "all" || active === "inbox" ? undefined : active;
  const open = groups.overdue.length + groups.today.length + groups.upcoming.length + groups.someday.length;
  async function add() {
    const clean = title.trim();
    if (!clean) return;
    // Clear before the write so text typed during the save starts a new task.
    setTitle("");
    try {
      await quickAddTask(clean, listId ?? null);
    } catch (e) {
      setTitle((typed) => typed || clean);
      throw e;
    }
  }
  const sections = (["overdue", "today", "upcoming", "someday"] as Group[]).filter(
    (g) => groups[g].length > 0,
  );
  return (
    <Page
      compact
      scene="todo"
      title="To-do"
      eyebrow={open + " open · " + groups.done.length + " done"}
      onBack={() => (router.canGoBack() ? router.back() : router.replace("/apps"))}
      headerAction={
        <HeaderControl
          icon="edit"
          label="Manage lists"
          expanded={managing}
          onPress={() => setManaging(true)}
        />
      }
      footer={<Add label="Add task" onPress={() => openTask(listId ? { list: listId } : {})} />}
    >
      <View style={styles.quick}>
        <View style={{ flex: 1 }}>
          <Field
            label="New task"
            hideLabel
            placeholder="Add a task"
            value={title}
            onChangeText={setTitle}
            maxLength={200}
            returnKeyType="done"
            // Web ignores submitBehavior, so keep focus there for the next entry.
            {...(Platform.OS === "web" ? { blurOnSubmit: false } : { submitBehavior: "submit" as const })}
            onSubmitEditing={() => run(add)}
          />
        </View>
        <Btn title="Add" primary disabled={!title.trim()} onPress={add} />
      </View>
      <ChipRow label="Task lists">
        {[
          { id: "all", name: "All" },
          { id: "inbox", name: "Inbox" },
          ...lists.map((l) => ({ id: l.id, name: l.value.name })),
        ].map((f) => (
          <Btn
            key={f.id}
            pill
            title={f.name}
            selected={active === f.id}
            onPress={() => setFilter(f.id)}
          />
        ))}
      </ChipRow>
      {open === 0 && groups.done.length === 0 ? (
        <Card>
          <EmptyState
            compact
            icon="check"
            title="Nothing to do"
            description="Type a task above, or tap Add task to give it a date, priority and steps."
          />
        </Card>
      ) : (
        <>
          {open === 0 && (
            <View style={styles.caughtUp}>
              <SceneArt scene="check" width={120} />
              <Text style={[typography.body, { color: c.muted }]}>
                All caught up.
              </Text>
            </View>
          )}
          {sections.map((g) => (
            <View key={g} style={styles.section}>
              <GroupLabel style={g === "overdue" ? { color: c.danger } : undefined}>
                {groupTitles[g] + " · " + groups[g].length}
              </GroupLabel>
              <Card>
                <LongTaskList tasks={groups[g]} today={today} lists={active === "all" ? lists : undefined} />
              </Card>
            </View>
          ))}
          {groups.done.length > 0 && (
            <View style={styles.section}>
              <Row>
                <Btn
                  quiet
                  title={(showDone ? "Hide" : "Show") + " completed · " + groups.done.length}
                  expanded={showDone}
                  onPress={() => setShowDone(!showDone)}
                />
                <Btn
                  quiet
                  danger
                  title="Clear completed"
                  onPress={() =>
                    void confirm({
                      tone: "danger",
                      icon: "delete",
                      title: "Clear completed tasks?",
                      description: "Completed tasks in this view are deleted. Your weekly totals in Insights drop with them.",
                      details: [{ label: "Tasks", value: String(groups.done.length) }],
                      confirmLabel: "Clear tasks",
                      destructive: true,
                      onConfirm: () => clearCompleted(active),
                    })
                  }
                />
              </Row>
              {showDone && (
                <Reveal>
                  <Card>
                    <LongTaskList tasks={groups.done} today={today} lists={active === "all" ? lists : undefined} />
                  </Card>
                </Reveal>
              )}
            </View>
          )}
        </>
      )}
      {managing && (
        <ListManager
          lists={lists}
          onRemoved={(id) => id === filter && setFilter("all")}
          onClose={() => setManaging(false)}
        />
      )}
    </Page>
  );
}

export function TodoWidget() {
  const c = useColors();
  const today = dayKey(useNow());
  const rows = useHub((s) => s.rows);
  const items = useMemo(() => dueNow(selectTodo(rows).tasks, today), [rows, today]);
  return (
    <View style={{ gap: spacing.sm }}>
      <WidgetHeading
        title="Tasks due today"
        count={items.length + " open"}
        label="See all tasks"
        onPress={() => router.push("/todo")}
      />
      <Card>
        {items.length ? (
          <TaskList tasks={items.slice(0, 5)} today={today} compact />
        ) : (
          <View style={{ padding: spacing.lg, gap: spacing.sm }}>
            <Text style={[typography.body, { color: c.muted }]}>Nothing due today.</Text>
            <Btn title="Add task" icon="plus" onPress={() => openTask({ due: today })} />
          </View>
        )}
      </Card>
    </View>
  );
}

export function TodoInsights() {
  const today = dayKey(useNow());
  const rows = useHub((s) => s.rows);
  const week = useMemo(
    () => completionWeek(selectTodo(rows).tasks, today, (ms) => dayKey(new Date(ms))),
    [rows, today],
  );
  return (
    <WeekChart
      days={week.days}
      total={week.total}
      title="Task completions"
      noun="tasks completed"
      open={{ label: "Open To-do", href: "/todo" }}
    />
  );
}

const styles = StyleSheet.create({
  caughtUp: { alignItems: "center", gap: spacing.sm, paddingVertical: spacing.md },
  row: {
    paddingStart: 4,
    paddingEnd: spacing.lg,
    minHeight: 61,
    flexDirection: "row",
    alignItems: "center",
  },
  body: { flex: 1, minWidth: 0, paddingVertical: spacing.md, gap: 2 },
  metaRow: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", columnGap: 10, rowGap: 4 },
  meta: { flexDirection: "row", alignItems: "center", gap: 4, maxWidth: "100%" },
  card: { borderCurve: "continuous", borderRadius: layout.radius, overflow: "hidden" },
  section: { gap: spacing.sm },
  quick: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  listRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, minHeight: 44 },
});
