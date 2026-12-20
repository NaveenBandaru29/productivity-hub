import { formatDate } from "../hub/format-date";
import React, { useMemo, useState } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { randomUUID } from "expo-crypto";
import { spacing, typography } from "../hub/design";
import { Picker } from "../hub/picker";
import { usePopup } from "../hub/popup";
import { useHub } from "../hub/storage";
import { Btn, Field, Page, Row, useColors, useNow } from "../hub/ui";
import { TaskCheck } from "../reminders/check";
import { dateSchema, dayKey, shiftDay } from "../reminders/model";
import { HeaderControl } from "../reminders/reminder-controls";
import { deleteTask, saveTask } from "./actions";
import { blankTask, priorities, priorityLabels, selectTodo, type Task } from "./model";

function close() {
  if (router.canGoBack()) router.back();
  else router.replace("/todo");
}

function Choice({ label, children }: { label: string; children: React.ReactNode }) {
  const c = useColors();
  return (
    <View style={{ gap: 7 }}>
      <Text style={[typography.label, { color: c.muted }]}>{label}</Text>
      <View role="group" accessibilityLabel={label} style={styles.choices}>
        {children}
      </View>
    </View>
  );
}

export function TaskEditor() {
  const c = useColors();
  const params = useLocalSearchParams<{ id?: string; list?: string; due?: string }>();
  const today = dayKey(useNow());
  const rows = useHub((s) => s.rows);
  const { confirm } = usePopup();
  const { tasks, lists } = useMemo(() => selectTodo(rows), [rows]);
  const existing = params.id ? tasks.find((t) => t.id === params.id) : undefined;
  const [draft, setDraft] = useState<Task>(() =>
    existing
      ? existing.value
      : blankTask(
          Date.now(),
          params.due && dateSchema.safeParse(params.due).success ? params.due : null,
          params.list && lists.some((l) => l.id === params.list) ? params.list : null,
        ),
  );
  const [step, setStep] = useState("");
  const [busy, setBusy] = useState(false);
  const [closing, setClosing] = useState(false);
  const update = (patch: Partial<Task>) => setDraft((d) => ({ ...d, ...patch }));
  const tomorrow = shiftDay(today, 1);
  const custom = draft.due !== null && draft.due !== today && draft.due !== tomorrow;

  // While a delete is closing the editor, skip the "unavailable" page.
  if (params.id && !existing)
    return busy || closing ? null : (
      <Page narrow title="Task unavailable" description="This task was deleted.">
        <Btn title="Back to To-do" onPress={close} />
      </Page>
    );

  async function guarded(work: () => Promise<unknown>) {
    if (busy) return;
    setBusy(true);
    try {
      await work();
      setClosing(true);
      close();
    } finally {
      setBusy(false);
    }
  }
  function addStep() {
    const title = step.trim();
    if (!title || draft.subtasks.length >= 50) return;
    update({ subtasks: [...draft.subtasks, { id: randomUUID(), title, done: false }] });
    setStep("");
  }
  const valid = draft.title.trim().length > 0;
  return (
    <Page
      compact
      narrow
      fillScroll
      eyebrow={existing ? "To-do · Edit" : "To-do · New"}
      title={existing ? "Edit task" : "New task"}
      headerAction={<HeaderControl label="Close task" icon="close" onPress={close} />}
    >
      <Field
        label="Title"
        value={draft.title}
        onChangeText={(title) => update({ title })}
        placeholder="What needs doing?"
        maxLength={200}
        autoFocus={!existing}
      />
      <Field
        label="Notes"
        value={draft.note}
        onChangeText={(note) => update({ note })}
        placeholder="Optional details"
        maxLength={2000}
        multiline
      />
      <Choice label="Due">
        <Btn pill title="No date" selected={draft.due === null} onPress={() => update({ due: null })} />
        <Btn pill title="Today" selected={draft.due === today} onPress={() => update({ due: today })} />
        <Btn pill title="Tomorrow" selected={draft.due === tomorrow} onPress={() => update({ due: tomorrow })} />
        <Picker
          compact
          mode="date"
          dateLabel="Due date"
          value={draft.due ?? shiftDay(today, 7)}
          onChange={(due) => update({ due })}
          pill={{
            title: custom && draft.due ? formatDate(draft.due) : "Pick date",
            selected: custom,
          }}
        />
      </Choice>
      <Choice label="Priority">
        {priorities.map((p) => (
          <Btn
            key={p}
            pill
            title={p === "none" ? "None" : priorityLabels[p]}
            hint={"Priority: " + (p === "none" ? "None" : priorityLabels[p])}
            selected={draft.priority === p}
            onPress={() => update({ priority: p })}
          />
        ))}
      </Choice>
      <Choice label="List">
        <Btn pill title="Inbox" selected={draft.list === null} onPress={() => update({ list: null })} />
        {lists.map((l) => (
          <Btn
            key={l.id}
            pill
            title={l.value.name}
            selected={draft.list === l.id}
            onPress={() => update({ list: l.id })}
          />
        ))}
      </Choice>
      <View style={{ gap: spacing.sm }}>
        <Text style={[typography.label, { color: c.muted }]}>
          {"Steps" + (draft.subtasks.length ? " · " + draft.subtasks.filter((s) => s.done).length + "/" + draft.subtasks.length : "")}
        </Text>
        {draft.subtasks.map((s) => (
          <View key={s.id} style={styles.step}>
            <TaskCheck
              compact
              checked={s.done}
              label={s.title}
              onPress={() =>
                update({
                  subtasks: draft.subtasks.map((x) => (x.id === s.id ? { ...x, done: !x.done } : x)),
                })
              }
            />
            <Text
              style={[
                typography.body,
                {
                  flex: 1,
                  color: s.done ? c.muted : c.fg,
                  textDecorationLine: s.done ? "line-through" : "none",
                },
              ]}
            >
              {s.title}
            </Text>
            <Btn
              title={"Remove step " + s.title}
              icon="close"
              iconOnly
              quiet
              onPress={() => update({ subtasks: draft.subtasks.filter((x) => x.id !== s.id) })}
            />
          </View>
        ))}
        {draft.subtasks.length < 50 && (
          <View style={styles.addStep}>
            <View style={{ flex: 1 }}>
              <Field
                label="New step"
                hideLabel
                placeholder="Add a step"
                value={step}
                onChangeText={setStep}
                maxLength={200}
                returnKeyType="done"
                // Web ignores submitBehavior, so keep focus there for the next entry.
                {...(Platform.OS === "web" ? { blurOnSubmit: false } : { submitBehavior: "submit" as const })}
                onSubmitEditing={addStep}
              />
            </View>
            <Btn title="Add step" icon="plus" iconOnly disabled={!step.trim()} onPress={addStep} />
          </View>
        )}
      </View>
      <Row>
        <Btn
          primary
          title={existing ? "Save task" : "Add task"}
          disabled={!valid || busy}
          loading={busy}
          onPress={() => guarded(() => saveTask(draft, existing?.id))}
        />
        <Btn quiet title="Cancel" disabled={busy} onPress={close} />
        {existing && (
          <Btn
            quiet
            danger
            title="Delete task"
            icon="delete"
            disabled={busy}
            onPress={() =>
              void confirm({
                tone: "danger",
                icon: "delete",
                title: "Delete this task?",
                details: [{ label: "Task", value: existing.value.title }],
                confirmLabel: "Delete task",
                destructive: true,
                onConfirm: () => guarded(() => deleteTask(existing.id)),
              })
            }
          />
        )}
      </Row>
    </Page>
  );
}

const styles = StyleSheet.create({
  choices: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  step: { flexDirection: "row", alignItems: "center", gap: spacing.xs, marginStart: -10 },
  addStep: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
});
