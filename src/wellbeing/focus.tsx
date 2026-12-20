import { ActionSheet, SheetField } from "../hub/action-sheet";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Label, Row, useColors } from "../hub/ui";
import { layout, spacing, typography } from "../hub/design";
import { Picker } from "../hub/picker";
import { formatDate } from "../hub/format-date";
import { Reveal } from "../hub/motion";
import {
  Btn,
  Field,
  Panel,
  ActionRow,
  Disclosure,
  CardHeading,
  Choices,
  StatusRow,
} from "./ui";
import { ProgressRing } from "../hub/progress-ring";
import { useHub, useTimeFormat } from "../hub/storage";
import { clockTime, formatTime, type TimeFormat } from "../hub/format-time";
import { useWellbeingUsage } from "./usage-context";
import {
  removeFocusSchedule,
  saveFocusSchedule,
  startFocus,
  stopFocus,
} from "./focus-actions";
import {
  focusDuration,
  hasTargets,
  selectFocus,
  timerOnly,
  type FocusSession,
  type FocusSchedule,
  type FocusTargets,
} from "./focus-model";

const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
function dateTime(stamp: number, format: TimeFormat) {
  const date = new Date(stamp);
  return (
    formatDate(date) +
    " · " +
    formatTime(clockTime(date.getHours(), date.getMinutes()), format)
  );
}

function ActiveSession({ session }: { session: FocusSession }) {
  const c = useColors();
  const [now, setNow] = useState(Date.now);
  const [confirm, setConfirm] = useState(false);
  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);
  const left = Math.max(0, Math.ceil((session.endAt - now) / 1000));
  const progress = (now - session.startAt) / (session.endAt - session.startAt);
  const detail =
    (session.source === "instant" ? "Instant session" : "Scheduled session") +
    " · " +
    Math.round((session.endAt - session.startAt) / 60000) +
    " min";
  return (
    <Panel>
      <CardHeading title={session.name} icon="time" detail={detail} />
      <View style={[styles.timer, { backgroundColor: c.surface }]}>
        <ProgressRing
          value={progress}
          size={196}
          stroke={5}
          label={
            Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0")
          }
          accessibilityLabel={
            Math.floor(left / 60) +
            " minutes and " +
            (left % 60) +
            " seconds remaining"
          }
        />
        <Text style={{ ...typography.caption, color: c.muted }}>
          Time remaining
        </Text>
      </View>
      <Row>
        <Btn title="End early" onPress={() => setConfirm(true)} />
      </Row>
      {confirm && (
        <ActionSheet
          title="End this session early?"
          closeLabel="Close confirmation"
          onClose={() => setConfirm(false)}
        >
          <Label small>
            This session will appear as interrupted in your history.
          </Label>
          <Row>
            <Btn title="Keep focusing" onPress={() => setConfirm(false)} />
            <Btn
              title="End session"
              danger
              onPress={() => stopFocus(session.id)}
            />
          </Row>
        </ActionSheet>
      )}
    </Panel>
  );
}

function TargetPicker({
  targets,
  onChange,
}: {
  targets: FocusTargets;
  onChange: (targets: FocusTargets) => void;
}) {
  const { days, status } = useWellbeingUsage();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const apps = useMemo(() => {
    const index = new Map<string, string>();
    for (const day of days)
      for (const app of day.apps) index.set(app.packageName, app.label);
    for (const id of targets.apps) if (!index.has(id)) index.set(id, id);
    return Array.from(index, ([id, label]) => ({ id, label })).sort((a, b) =>
      a.label.localeCompare(b.label),
    );
  }, [days, targets.apps]);
  const categories = [
    ...new Set([
      ...days.flatMap((d) => d.apps.map((a) => a.category)),
      ...targets.categories,
    ]),
  ]
    .filter(Boolean)
    .sort();
  function toggle(key: keyof FocusTargets, value: string) {
    const next = targets[key].includes(value)
      ? targets[key].filter((v) => v !== value)
      : [...targets[key], value];
    onChange({ ...targets, [key]: next });
  }
  const canSelect = status?.supported && status.granted && status.enabled;
  const selected = hasTargets(targets);
  return (
    <View style={{ gap: 8 }}>
      <Label small>
        {selected
          ? targets.apps.length +
            " apps · " +
            targets.categories.length +
            " categories selected"
          : "Timer only"}
      </Label>
      {canSelect || selected ? (
        <Btn title="Choose apps or categories" onPress={() => setOpen(!open)} />
      ) : (
        <Label small>
          {status?.supported
            ? "Turn on usage access and collection to choose device targets."
            : "App and category targets are available on supported Android devices."}
        </Label>
      )}
      {open && (
        <ActionSheet
          title="Apps and categories"
          closeLabel="Close targets"
          onClose={() => setOpen(false)}
        >
          <Label bold>Categories</Label>
          <Row>
            {categories.map((cat) => (
              <Btn
                key={cat}
                title={cat}
                selected={targets.categories.includes(cat)}
                onPress={() => toggle("categories", cat)}
              />
            ))}
          </Row>
          <Label bold>Apps</Label>
          {apps.length > 0 ? (
            <SheetField
              label="Find an app"
              value={search}
              onChangeText={setSearch}
            />
          ) : (
            <Label small>
              Apps appear here after this device records usage.
            </Label>
          )}
          <Row>
            {apps
              .filter(
                (a) =>
                  a.label.toLowerCase().includes(search.toLowerCase()) ||
                  a.id.includes(search.toLowerCase()),
              )
              .map((a) => (
                <Btn
                  key={a.id}
                  title={a.label}
                  hint={a.label + ", " + a.id}
                  selected={targets.apps.includes(a.id)}
                  onPress={() => toggle("apps", a.id)}
                />
              ))}
          </Row>
          <Btn title="Done" onPress={() => setOpen(false)} />
        </ActionSheet>
      )}
    </View>
  );
}

const focusModes = [
  { value: "now", label: "Start now", icon: "time" },
  { value: "repeat", label: "Schedule", icon: "calendar" },
] as const;

function FocusEditor({
  existing,
  targets: initialTargets,
  onDone,
  onStarted,
}: {
  existing?: FocusSchedule;
  targets?: FocusTargets;
  onDone: () => void;
  onStarted?: () => void;
}) {
  const [repeat, setRepeat] = useState(Boolean(existing));
  const [name, setName] = useState(existing?.name ?? "");
  const [duration, setDuration] = useState(
    String(existing?.durationMinutes ?? 25),
  );
  const [time, setTime] = useState(existing?.time ?? "09:00");
  const [days, setDays] = useState(existing?.days ?? [1, 2, 3, 4, 5]);
  const [targets, setTargets] = useState(initialTargets ?? timerOnly);
  const [saving, setSaving] = useState(false);
  const lock = useRef(false);
  const [notice, setNotice] = useState("");
  const minutes = Number(duration);
  const needsTargets = Boolean(
    existing?.requiresTargets &&
    !hasTargets(initialTargets ?? timerOnly()) &&
    !hasTargets(targets),
  );
  const valid =
    focusDuration.safeParse(minutes).success &&
    (!repeat || days.length > 0) &&
    !needsTargets;
  async function submit() {
    if (lock.current || !valid) return;
    lock.current = true;
    setSaving(true);
    try {
      const title = name.trim() || "Focus session";
      if (repeat)
        await saveFocusSchedule(
          { name: title, durationMinutes: minutes, time, days },
          targets,
          existing?.id,
        );
      else {
        await startFocus(title, minutes, targets);
        onStarted?.();
      }
      setNotice(repeat ? "Schedule saved." : "Session started.");
      onDone();
    } finally {
      lock.current = false;
      setSaving(false);
    }
  }
  return (
    <Panel>
      <CardHeading
        title={existing ? "Edit schedule" : "New session"}
        icon="time"
        detail="Choose how long you want to focus."
      />
      {!existing && (
        <Choices
          options={focusModes}
          value={repeat ? "repeat" : "now"}
          label="Focus session type"
          sliding
          onChange={(mode) => {
            setRepeat(mode === "repeat");
            setNotice("");
          }}
        />
      )}
      <Field
        label="Session name"
        placeholder="Focus session"
        value={name}
        maxLength={120}
        onChangeText={setName}
      />
      <Field
        label="Duration in minutes"
        keyboardType="number-pad"
        value={duration}
        onChangeText={setDuration}
      />
      {!existing && (
        <Row>
          {[15, 25, 45, 60].map((preset) => (
            <Btn
              key={preset}
              title={preset + " min"}
              selected={minutes === preset}
              onPress={() => setDuration(String(preset))}
            />
          ))}
        </Row>
      )}
      {!focusDuration.safeParse(minutes).success && (
        <Label small>Enter a whole number from 1 to 1,440.</Label>
      )}
      {repeat && (
        <Reveal style={styles.scheduleFields}>
          <Label small>Repeat on</Label>
          <Row>
            {weekdays.map((day, i) => (
              <Btn
                key={day}
                title={day}
                selected={days.includes(i)}
                onPress={() =>
                  setDays(
                    days.includes(i)
                      ? days.filter((v) => v !== i)
                      : [...days, i].sort(),
                  )
                }
              />
            ))}
          </Row>
          {days.length === 0 && <Label small>Choose at least one day.</Label>}
          <View style={styles.localTime}>
            <Label small>Local start time</Label>
            <Picker compact mode="time" value={time} onChange={setTime} />
          </View>
        </Reveal>
      )}
      <TargetPicker targets={targets} onChange={setTargets} />
      {needsTargets && (
        <Label small>
          Choose device targets to activate this restored schedule.
        </Label>
      )}
      <View style={styles.scheduleFields}>
        <Btn
          primary
          icon={repeat ? undefined : "time"}
          title={repeat ? "Save schedule" : "Start focus"}
          disabled={saving || !valid}
          onPress={submit}
        />
        {existing && <Btn title="Cancel editing" onPress={onDone} />}
      </View>
      {notice ? <Label small>{notice}</Label> : null}
    </Panel>
  );
}

export function FocusPanel({
  wide = false,
  onStarted,
}: { wide?: boolean; onStarted?: () => void } = {}) {
  const rows = useHub((s) => s.rows);
  const { sessions, schedules, bindings } = useMemo(
    () => selectFocus(rows),
    [rows],
  );
  const format = useTimeFormat();
  const [edit, setEdit] = useState<string | null>(null);
  const [remove, setRemove] = useState<string | null>(null);
  const [limit, setLimit] = useState(10);
  const active = sessions
    .filter((s) => s.status === "active")
    .sort((a, b) => a.endAt - b.endAt);
  const history = sessions
    .filter((s) => s.endedAt !== undefined)
    .sort((a, b) => b.endedAt! - a.endedAt!);
  const editing = schedules.find((s) => s.id === edit);
  return (
    <View style={[styles.stack, wide && styles.columns]}>
      <View style={[styles.stack, wide && styles.main]}>
        {active.map((s) => (
          <Reveal key={s.id} exit={false}>
            <ActiveSession session={s} />
          </Reveal>
        ))}
        <FocusEditor
          key={editing?.id ?? "new"}
          existing={editing}
          targets={editing && bindings.get(editing.id)?.targets}
          onDone={() => setEdit(null)}
          onStarted={onStarted}
        />
      </View>
      <View style={[styles.stack, wide && styles.side]}>
        <Disclosure
          title="Schedules"
          icon="calendar"
          summary={schedules.length ? String(schedules.length) : undefined}
        >
          {schedules.length === 0 && (
            <Label small>No recurring sessions yet.</Label>
          )}
          {schedules.map((s) => {
            const next = sessions.find(
              (v) => v.scheduleId === s.id && v.status === "scheduled",
            );
            const needsTargets =
              s.requiresTargets &&
              !hasTargets(bindings.get(s.id)?.targets ?? timerOnly());
            return (
              <View key={s.id} style={styles.scheduleFields}>
                <StatusRow
                  icon="repeat"
                  title={s.name}
                  detail={
                    s.days
                      .slice()
                      .sort()
                      .map((d) => weekdays[d])
                      .join(", ") +
                    " · " +
                    formatTime(s.time, format) +
                    " · " +
                    s.durationMinutes +
                    " min"
                  }
                />
                {needsTargets ? (
                  <Label small>Paused until you reselect device targets.</Label>
                ) : (
                  next && (
                    <Label small>Next · {dateTime(next.startAt, format)}</Label>
                  )
                )}
                {remove === s.id && (
                  <ActionSheet
                    title="Remove this schedule?"
                    closeLabel="Close confirmation"
                    onClose={() => setRemove(null)}
                  >
                    <Label>{s.name}</Label>
                    <Row>
                      <Btn
                        title="Keep schedule"
                        onPress={() => setRemove(null)}
                      />
                      <Btn
                        title="Confirm removal"
                        onPress={async () => {
                          await removeFocusSchedule(s.id);
                          setRemove(null);
                        }}
                      />
                    </Row>
                  </ActionSheet>
                )}
                <Row>
                  <Btn
                    title={needsTargets ? "Reselect targets" : "Edit schedule"}
                    onPress={() => {
                      setEdit(s.id);
                      onStarted?.();
                    }}
                  />
                  <Btn
                    title="Remove schedule"
                    onPress={() => setRemove(s.id)}
                  />
                </Row>
              </View>
            );
          })}
        </Disclosure>
        <Panel>
          <CardHeading title="Session history" icon="history" />
          {history.length === 0 && (
            <Label small>Your finished sessions will appear here.</Label>
          )}
          {history.slice(0, limit).map((s) => (
            <StatusRow
              key={s.id}
              icon={s.status === "completed" ? "check" : "time"}
              title={s.name}
              detail={
                (s.status === "completed" ? "Completed" : "Interrupted") +
                " · " +
                Math.floor((s.endedAt! - s.startAt) / 60000) +
                " min · " +
                dateTime(s.startAt, format)
              }
            />
          ))}
          {history.length > limit && (
            <Btn
              title="Show more sessions"
              onPress={() => setLimit(limit + 10)}
            />
          )}
        </Panel>
      </View>
    </View>
  );
}

export function FocusSummary({ onOpenFocus }: { onOpenFocus: () => void }) {
  const rows = useHub((s) => s.rows);
  const { sessions } = useMemo(() => selectFocus(rows), [rows]);
  const format = useTimeFormat();
  const active = sessions
    .filter((s) => s.status === "active")
    .sort((a, b) => a.endAt - b.endAt);
  const next = sessions
    .filter((s) => s.status === "scheduled")
    .sort((a, b) => a.startAt - b.startAt)[0];
  const detail = active.length
    ? active[0].name +
      " · " +
      (active.length > 1 ? active.length + " active · " : "") +
      "Ends " +
      dateTime(active[0].endAt, format)
    : next
      ? next.name + " · Next " + dateTime(next.startAt, format)
      : "Start a 25-minute session or choose your own duration.";
  return (
    <ActionRow
      title="Focus"
      detail={detail}
      icon="time"
      label={active.length ? "Open focus" : "Start focus"}
      onPress={onOpenFocus}
    />
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.lg },
  columns: { flexDirection: "row", alignItems: "flex-start" },
  main: { flex: 3, minWidth: 0 },
  side: { flex: 2, minWidth: 0 },
  timer: {
    borderRadius: layout.controlRadius,
    padding: spacing.lg,
    gap: spacing.xs,
    alignItems: "center",
  },
  localTime: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  scheduleFields: { gap: 10 },
});
