import React, { useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { spacing, typography } from "../hub/design";
import { formatDate } from "../hub/format-date";
import { Picker } from "../hub/picker";
import { useLeaveGuard } from "../hub/leave-guard";
import { removeFeedback, successFeedback } from "../hub/haptics";
import { showToast } from "../hub/toast-store";
import { useHub } from "../hub/storage";
import { ActionHint, Btn, Field, FormActions, Page, run, useColors, useNow } from "../hub/ui";
import { dateSchema, dayKey } from "../reminders/model";
import { HeaderControl } from "../reminders/reminder-controls";
import { groupTasks, selectTodo } from "../todo/model";
import { askForAlerts } from "../hub/alert-access";
import { deleteEvent, reconcilePlannerAlerts, restoreEvent, saveEvent } from "./actions";
import {
  alertLabels,
  alertOffsets,
  blankEvent,
  defaultEnd,
  duration,
  formatDuration,
  fromMinutes,
  overlaps,
  selectPlanner,
  toMinutes,
  type PlannerEvent,
} from "./model";

function close() {
  if (router.canGoBack()) router.back();
  else router.replace("/calendar");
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

/** Rounds the current time up to the next half hour, for a new timed event. */
function nextSlot(now: Date) {
  const minutes = Math.ceil((now.getHours() * 60 + now.getMinutes() + 1) / 30) * 30;
  return fromMinutes(Math.min(minutes, 23 * 60));
}

export function EventEditor() {
  const c = useColors();
  const now = useNow();
  const today = dayKey(now);
  const params = useLocalSearchParams<{ id?: string; date?: string }>();
  const rows = useHub((s) => s.rows);
  const { events } = useMemo(() => selectPlanner(rows), [rows]);
  const existing = params.id ? events.find((e) => e.id === params.id) : undefined;
  const [draft, setDraft] = useState<PlannerEvent>(() =>
    existing
      ? existing.value
      : blankEvent(
          params.date && dateSchema.safeParse(params.date).success ? params.date : today,
          Date.now(),
        ),
  );
  const [busy, setBusy] = useState(false);
  const [closing, setClosing] = useState(false);
  const tasks = useMemo(() => {
    const groups = groupTasks(selectTodo(rows).tasks, today);
    return [...groups.overdue, ...groups.today, ...groups.upcoming, ...groups.someday];
  }, [rows, today]);
  const linked = draft.task ? selectTodo(rows).tasks.find((t) => t.id === draft.task) : undefined;
  const [initial] = useState(() => JSON.stringify(draft));
  const leave = useLeaveGuard(!closing && JSON.stringify(draft) !== initial, "event");
  const update = (patch: Partial<PlannerEvent>) => setDraft((d) => ({ ...d, ...patch }));

  if (params.id && !existing)
    return busy || closing ? null : (
      <Page narrow title="Event unavailable" description="This event was deleted.">
        <Btn title="Back to Calendar" onPress={close} />
      </Page>
    );

  async function guarded(work: () => Promise<unknown>) {
    if (busy) return;
    setBusy(true);
    try {
      await work();
      setClosing(true);
      leave(close);
    } finally {
      setBusy(false);
    }
  }
  async function save() {
    await saveEvent(draft, existing?.id);
    successFeedback();
    showToast((existing ? "Event saved for " : "Event added for ") + formatDate(draft.date));
    // Never waits for the answer: the event is saved either way.
    if (draft.alert !== null)
      run(async () => {
        const allowed = await askForAlerts({
          title: "Get event alerts",
          why: "Without them, no alert appears before this event.",
        });
        if (allowed) await reconcilePlannerAlerts();
      });
  }

  const timed = draft.start !== null;
  const badEnd = draft.start !== null && draft.end !== null && draft.end <= draft.start;
  const valid = draft.title.trim().length > 0 && !badEnd;
  const clashes =
    timed && !badEnd
      ? overlaps(events, {
          kind: "planner.event",
          id: existing?.id ?? "draft",
          updated: 0,
          deleted: false,
          value: draft,
        })
      : [];
  return (
    <Page
      compact
      narrow
      fillScroll
      title={existing ? "Edit event" : "New event"}
      headerAction={<HeaderControl label="Close event" icon="close" onPress={close} />}
      actions={
        <>
          {!draft.title.trim() && <ActionHint>Enter a title.</ActionHint>}
          <Btn
            primary
            title={existing ? "Save event" : "Add event"}
            disabled={!valid || busy}
            loading={busy}
            onPress={() => guarded(save)}
          />
        </>
      }
    >
      <Field
        label="Title"
        value={draft.title}
        onChangeText={(title) => update({ title })}
        placeholder="What's planned?"
        maxLength={200}
        autoFocus={!existing}
      />
      <View style={{ gap: 7 }}>
        <Text style={[typography.label, { color: c.muted }]}>Date</Text>
        <Picker compact mode="date" value={draft.date} onChange={(date) => update({ date })} />
      </View>
      <Choice label="Time">
        <Btn
          pill
          title="All day"
          selected={!timed}
          onPress={() => update({ start: null, end: null, alert: null })}
        />
        <Btn
          pill
          title="Set a time"
          selected={timed}
          onPress={() => {
            if (timed) return;
            const start = nextSlot(now);
            update({ start, end: defaultEnd(start) });
          }}
        />
      </Choice>
      {timed && draft.start && (
        <View style={styles.times}>
          <View style={{ gap: 7 }}>
            <Text style={[typography.label, { color: c.muted }]}>Starts</Text>
            <Picker
              compact
              mode="time"
              value={draft.start}
              onChange={(start) => {
                // Moving the start keeps the event's length when it can.
                const length = duration(draft) || 60;
                const end = fromMinutes(toMinutes(start) + length);
                update({ start, end: end > start ? end : null });
              }}
            />
          </View>
          <View style={{ gap: 7 }}>
            <Text style={[typography.label, { color: c.muted }]}>Ends</Text>
            {draft.end ? (
              <Picker compact mode="time" value={draft.end} onChange={(end) => update({ end })} />
            ) : (
              <Btn
                pill
                title="Add end time"
                onPress={() => update({ end: defaultEnd(draft.start!) })}
              />
            )}
          </View>
        </View>
      )}
      {badEnd && (
        <Text accessibilityRole="alert" style={[typography.caption, { color: c.danger }]}>
          The end time must be after the start.
        </Text>
      )}
      {timed && !badEnd && (draft.end || clashes.length > 0) && (
        <Text style={[typography.caption, { color: clashes.length ? c.danger : c.muted }]}>
          {[
            draft.end && formatDuration(duration(draft)),
            clashes.length &&
              "Overlaps " +
                clashes
                  .slice(0, 2)
                  .map((e) => e.value.title)
                  .join(" and ") +
                (clashes.length > 2 ? " and " + (clashes.length - 2) + " more" : ""),
          ]
            .filter(Boolean)
            .join(" · ")}
        </Text>
      )}
      {timed && (
        <Choice label="Alert">
          <Btn pill title="None" selected={draft.alert === null} onPress={() => update({ alert: null })} />
          {alertOffsets.map((offset) => (
            <Btn
              key={offset}
              pill
              title={alertLabels[offset]}
              hint={"Alert " + alertLabels[offset].toLowerCase()}
              selected={draft.alert === offset}
              onPress={() => update({ alert: offset })}
            />
          ))}
        </Choice>
      )}
      <Choice label="Linked task">
        <Btn pill title="None" selected={draft.task === null} onPress={() => update({ task: null })} />
        {linked && linked.value.completed !== null && (
          <Btn pill selected title={linked.value.title + " (done)"} onPress={() => {}} />
        )}
        {tasks.slice(0, 12).map((t) => (
          <Btn
            key={t.id}
            pill
            title={t.value.title}
            hint={"Link task " + t.value.title + (t.value.due ? ", due " + formatDate(t.value.due) : "")}
            selected={draft.task === t.id}
            onPress={() => update({ task: t.id })}
          />
        ))}
      </Choice>
      <Field
        label="Notes"
        value={draft.note}
        onChangeText={(note) => update({ note })}
        placeholder="Optional details"
        maxLength={2000}
        multiline
      />
      {existing && (
        <FormActions>
          <Btn
            quiet
            danger
            title="Delete event"
            icon="delete"
            disabled={busy}
            onPress={() =>
              guarded(async () => {
                await deleteEvent(existing.id);
                removeFeedback();
                showToast("Event deleted", {
                  label: "Undo",
                  onPress: () => restoreEvent(existing.id),
                });
              })
            }
          />
        </FormActions>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  choices: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  times: { flexDirection: "row", flexWrap: "wrap", gap: spacing.lg },
});
