import React, { useEffect, useMemo, useRef, useState } from "react";
import type BottomSheet from "@gorhom/bottom-sheet";
import { StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { layout, spacing, typography } from "../hub/design";
import { clockTime, formatTime } from "../hub/format-time";
import { ActionSheet } from "../hub/action-sheet";
import { Reveal, Touch } from "../hub/motion";
import { usePopup } from "../hub/popup";
import { ProgressRing } from "../hub/progress-ring";
import { useHub, useTimeFormat } from "../hub/storage";
import { ToggleSwitch } from "../hub/toggle-switch";
import { Btn, GroupLabel, Label, Page, Panel, Row, run, useColors, useNow } from "../hub/ui";
import { dayKey } from "../reminders/model";
import { HeaderControl } from "../reminders/reminder-controls";
import { WeekChart } from "../reminders/week-chart";
import { toggleTask } from "../todo/actions";
import { dueNow, groupTasks, selectTodo } from "../todo/model";
import {
  choosePomodoroPhase,
  clearPomodoroHistory,
  deletePomodoroSession,
  focusOnTask,
  pausePomodoro,
  reconcilePomodoro,
  resetPomodoro,
  savePomodoroSettings,
  skipPomodoro,
  startPomodoro,
} from "./actions";
import { Hourglass } from "./hourglass";
import { enablePomodoroPermission } from "./alerts";
import {
  clock,
  dayStats,
  focusWeek,
  phases,
  phaseTitles,
  progress,
  remainingMs,
  selectPomodoro,
  type PomodoroSettings,
  type Timer,
} from "./model";

const dayOf = (ms: number) => dayKey(new Date(ms));

/** Re-renders each second while the timer runs and settles a phase that ends. */
function useTimerClock(timer: Timer) {
  const [now, setNow] = useState(Date.now);
  const running = timer.status === "running";
  useEffect(() => {
    if (!running) return;
    const tick = () => setNow(Date.now());
    // Catch up at once after a start or resume, then tick each second.
    const first = setTimeout(tick, 0);
    const interval = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(interval);
    };
  }, [running, timer.endsAt]);
  const ended = running && timer.endsAt !== null && timer.endsAt <= now;
  useEffect(() => {
    if (ended) run(reconcilePomodoro);
  }, [ended]);
  return now;
}

function statusLine(timer: Timer, settings: PomodoroSettings) {
  if (timer.phase === "focus")
    return "Round " + Math.min(timer.round + 1, settings.rounds) + " of " + settings.rounds;
  return timer.phase === "long" ? "Cycle complete · rest up" : "Round " + timer.round + " of " + settings.rounds + " done";
}

function spokenClock(ms: number) {
  const seconds = Math.ceil(ms / 1000);
  return Math.floor(seconds / 60) + " minutes and " + (seconds % 60) + " seconds remaining";
}

function TimerPanel({ timer, settings }: { timer: Timer; settings: PomodoroSettings }) {
  const c = useColors();
  const now = useTimerClock(timer);
  const left = remainingMs(timer, now);
  const idle = timer.status === "idle";
  return (
    <Panel>
      <View role="group" accessibilityLabel="Phase" style={styles.pills}>
        {phases.map((phase) => (
          <Btn
            key={phase}
            pill
            title={phaseTitles[phase]}
            selected={timer.phase === phase}
            disabled={!idle && timer.phase !== phase}
            onPress={() => choosePomodoroPhase(phase)}
          />
        ))}
      </View>
      <View style={[styles.timer, { backgroundColor: c.surface }]}>
        {/* A new phase refills the glass, so fade it in rather than snapping the sand. */}
        <Reveal key={timer.phase} exit={false}>
          <Hourglass
            value={progress(timer, now)}
            running={timer.status === "running"}
            label={clock(left)}
            accessibilityLabel={phaseTitles[timer.phase] + ", " + spokenClock(left)}
          />
        </Reveal>
        {/* Re-enter the caption when the phase or status changes, not on every tick. */}
        <Reveal key={timer.phase + timer.status} exit={false}>
          <Text style={[typography.caption, { color: c.muted }]}>
            {(timer.status === "paused" ? "Paused · " : "") + statusLine(timer, settings)}
          </Text>
        </Reveal>
      </View>
      {/* Every control stays mounted and the main one keeps a steady width, so
          starting, pausing or resetting never slides the buttons sideways. */}
      <View style={styles.actions}>
        <View style={styles.primary}>
          {timer.status === "running" ? (
            <Btn primary title="Pause" icon="pause" onPress={pausePomodoro} />
          ) : (
            <Btn
              primary
              title={timer.status === "paused" ? "Resume" : "Start " + phaseTitles[timer.phase].toLowerCase()}
              icon="play"
              onPress={startPomodoro}
            />
          )}
        </View>
        <Btn title="Skip" icon="next" onPress={skipPomodoro} />
        <Btn quiet title="Reset" icon="undo" disabled={idle} onPress={resetPomodoro} />
      </View>
    </Panel>
  );
}

function TaskPanel({ task }: { task: string | null }) {
  const c = useColors();
  const today = dayKey(useNow());
  const rows = useHub((s) => s.rows);
  const tasks = useMemo(() => {
    const { tasks } = selectTodo(rows);
    const groups = groupTasks(tasks, today);
    return [...dueNow(tasks, today), ...groups.upcoming, ...groups.someday];
  }, [rows, today]);
  const current = tasks.find((t) => t.id === task);
  const [choosing, setChoosing] = useState(false);
  const sheet = useRef<BottomSheet>(null);
  const choose = async (id: string | null) => {
    await focusOnTask(id);
    sheet.current?.close();
  };
  return (
    <Panel title="Focusing on">
      <Label bold={!!current}>{current ? current.value.title : "No task selected"}</Label>
      {tasks.length === 0 && !current ? (
        <Label small>Add tasks in To-do to link a focus round to one.</Label>
      ) : (
        <Row>
          <Btn
            title={current ? "Change task" : "Choose a task"}
            expanded={choosing}
            onPress={() => setChoosing(true)}
          />
          {current && (
            <Btn
              quiet
              title="Mark task done"
              icon="check"
              onPress={async () => {
                await toggleTask(current.id);
                await focusOnTask(null);
              }}
            />
          )}
        </Row>
      )}
      {choosing && (
        <ActionSheet
          sheetRef={sheet}
          title="Focus on a task"
          subtitle="Rounds you finish are logged against it."
          closeLabel="Close task list"
          onClose={() => setChoosing(false)}
        >
          <View role="group" accessibilityLabel="Tasks" style={styles.pills}>
            <Btn pill title="No task" selected={!current} onPress={() => choose(null)} />
            {tasks.slice(0, 12).map((t) => (
              <Btn
                key={t.id}
                pill
                title={t.value.title}
                selected={t.id === current?.id}
                onPress={() => choose(t.id)}
              />
            ))}
          </View>
        </ActionSheet>
      )}
      {!current && task && (
        <Text style={[typography.caption, { color: c.muted }]}>The linked task was completed or deleted.</Text>
      )}
    </Panel>
  );
}

function Choice({
  label,
  value,
  options,
  unit,
  onChange,
}: {
  label: string;
  value: number;
  options: number[];
  unit: string;
  onChange: (value: number) => void;
}) {
  const all = options.includes(value) ? options : [...options, value].sort((a, b) => a - b);
  return (
    <View style={{ gap: spacing.sm }}>
      <Label small>{label}</Label>
      <View role="group" accessibilityLabel={label} style={styles.pills}>
        {all.map((n) => (
          <Btn
            key={n}
            pill
            title={n + " " + unit}
            selected={n === value}
            onPress={() => onChange(n)}
          />
        ))}
      </View>
    </View>
  );
}

function SettingsSheet({ settings, onClose }: { settings: PomodoroSettings; onClose: () => void }) {
  const c = useColors();
  const [notice, setNotice] = useState<string | null>(null);
  const save = (patch: Partial<PomodoroSettings>) => savePomodoroSettings(patch);
  const toggle = (label: string, key: "autoBreaks" | "autoFocus", hint: string) => (
    <View style={styles.toggle}>
      <View style={{ flex: 1, gap: 2 }}>
        <Label>{label}</Label>
        <Label small>{hint}</Label>
      </View>
      <ToggleSwitch label={label} value={settings[key]} onValueChange={(v) => run(() => save({ [key]: v }))} />
    </View>
  );
  return (
    <ActionSheet title="Timer settings" closeLabel="Close timer settings" onClose={onClose}>
      <Choice label="Focus length" unit="min" value={settings.focusMinutes} options={[15, 20, 25, 30, 45, 50, 60]} onChange={(v) => run(() => save({ focusMinutes: v }))} />
      <Choice label="Short break" unit="min" value={settings.shortMinutes} options={[3, 5, 10]} onChange={(v) => run(() => save({ shortMinutes: v }))} />
      <Choice label="Long break" unit="min" value={settings.longMinutes} options={[10, 15, 20, 30]} onChange={(v) => run(() => save({ longMinutes: v }))} />
      <Choice label="Rounds before a long break" unit="rounds" value={settings.rounds} options={[2, 3, 4, 5, 6]} onChange={(v) => run(() => save({ rounds: v }))} />
      <Choice label="Daily goal" unit="rounds" value={settings.dailyGoal} options={[4, 6, 8, 10, 12]} onChange={(v) => run(() => save({ dailyGoal: v }))} />
      {toggle("Start breaks automatically", "autoBreaks", "A break begins as soon as a focus round ends.")}
      {toggle("Start focus automatically", "autoFocus", "The next round begins when a break ends.")}
      <View style={styles.toggle}>
        <View style={{ flex: 1, gap: 2 }}>
          <Label>Phase alerts</Label>
          <Label small>Notify when a focus round or break ends, even with the app closed.</Label>
        </View>
        <ToggleSwitch
          label="Phase alerts"
          value={settings.alerts}
          onValueChange={(on) =>
            run(async () => {
              setNotice(null);
              if (on) {
                const permission = await enablePomodoroPermission();
                if (permission !== "granted")
                  setNotice("Notifications are off for this app. Allow them in system settings to get phase alerts.");
              }
              await save({ alerts: on });
            })
          }
        />
      </View>
      {notice && <Text style={[typography.caption, { color: c.danger }]}>{notice}</Text>}
    </ActionSheet>
  );
}

function TodayPanel() {
  const c = useColors();
  const format = useTimeFormat();
  const { confirm } = usePopup();
  const today = dayKey(useNow());
  const rows = useHub((s) => s.rows);
  const { sessions, settings } = useMemo(() => selectPomodoro(rows), [rows]);
  const stats = useMemo(() => dayStats(sessions, today, dayOf), [sessions, today]);
  const time = (ms: number) => {
    const d = new Date(ms);
    return formatTime(clockTime(d.getHours(), d.getMinutes()), format);
  };
  return (
    <View style={{ gap: spacing.sm }}>
      <GroupLabel>{"Today · " + stats.count + " of " + settings.dailyGoal}</GroupLabel>
      <Panel>
        <View style={styles.goal}>
          <ProgressRing
            value={stats.count / settings.dailyGoal}
            size={56}
            label={String(stats.count)}
            accessibilityLabel={stats.count + " of " + settings.dailyGoal + " focus rounds today"}
          />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[typography.subheading, { color: c.fg }]}>
              {stats.count >= settings.dailyGoal ? "Daily goal reached" : settings.dailyGoal - stats.count + " rounds to your goal"}
            </Text>
            <Label small>{stats.minutes + " min focused today"}</Label>
          </View>
        </View>
        {stats.sessions.map((s, index) => (
          <Reveal key={s.id} style={[styles.session, { borderTopWidth: index === 0 ? 0 : 1, borderColor: c.divider }]}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[typography.button, { color: c.fg }]}>
                {time(s.value.startAt) + " – " + time(s.value.endAt)}
              </Text>
              <Label small>{s.value.minutes + " min" + (s.value.taskTitle ? " · " + s.value.taskTitle : "")}</Label>
            </View>
            <Btn
              title={"Delete round at " + time(s.value.endAt)}
              icon="delete"
              iconOnly
              quiet
              onPress={() => deletePomodoroSession(s.id)}
            />
          </Reveal>
        ))}
        {sessions.length > 0 && (
          <Row>
            <Btn
              quiet
              danger
              title="Clear history"
              onPress={() =>
                void confirm({
                  tone: "danger",
                  icon: "delete",
                  title: "Clear focus history?",
                  description: "Every logged focus round is deleted, including past days in Insights.",
                  details: [{ label: "Rounds", value: String(sessions.length) }],
                  confirmLabel: "Clear history",
                  destructive: true,
                  onConfirm: clearPomodoroHistory,
                })
              }
            />
          </Row>
        )}
      </Panel>
    </View>
  );
}

export function PomodoroScreen() {
  const rows = useHub((s) => s.rows);
  const { timer, settings, sessions } = useMemo(() => selectPomodoro(rows), [rows]);
  const today = dayKey(useNow());
  const count = useMemo(() => dayStats(sessions, today, dayOf).count, [sessions, today]);
  const [editing, setEditing] = useState(false);
  useEffect(() => run(reconcilePomodoro), []);
  return (
    <Page
      compact
      title="Pomodoro"
      eyebrow={count + " of " + settings.dailyGoal + " rounds today"}
      onBack={() => (router.canGoBack() ? router.back() : router.replace("/apps"))}
      headerAction={
        <HeaderControl
          icon="settings"
          label="Timer settings"
          expanded={editing}
          onPress={() => setEditing(true)}
        />
      }
    >
      <TimerPanel timer={timer} settings={settings} />
      <TaskPanel task={timer.task} />
      <TodayPanel />
      {editing && <SettingsSheet settings={settings} onClose={() => setEditing(false)} />}
    </Page>
  );
}

export function PomodoroWidget() {
  const c = useColors();
  const rows = useHub((s) => s.rows);
  const { timer, settings, sessions } = useMemo(() => selectPomodoro(rows), [rows]);
  const now = useTimerClock(timer);
  const today = dayKey(new Date(now));
  const count = useMemo(() => dayStats(sessions, today, dayOf).count, [sessions, today]);
  return (
    <View style={{ gap: spacing.sm }}>
      <View style={styles.widgetHead}>
        <Text style={[typography.eyebrow, { color: c.muted }]}>POMODORO</Text>
        <Touch
          accessibilityRole="button"
          accessibilityLabel="Open Pomodoro"
          onPress={() => router.push("/pomodoro")}
          hitSlop={{ top: 12, bottom: 8, left: 8, right: 4 }}
        >
          <Text style={[typography.label, { color: c.accent }]}>Open</Text>
        </Touch>
      </View>
      <View style={[styles.card, { borderColor: c.border, backgroundColor: c.surface }]}>
        <ProgressRing
          value={progress(timer, now)}
          size={72}
          stroke={4}
          label={clock(remainingMs(timer, now))}
          accessibilityLabel={phaseTitles[timer.phase] + ", " + spokenClock(remainingMs(timer, now))}
        />
        <View style={{ flex: 1, gap: 2 }}>
          <Text accessibilityRole="header" style={[typography.subheading, { color: c.fg }]}>
            {phaseTitles[timer.phase] + (timer.status === "paused" ? " · paused" : "")}
          </Text>
          <Label small>{count + " of " + settings.dailyGoal + " rounds today"}</Label>
        </View>
        {timer.status === "running" ? (
          <Btn title="Pause" icon="pause" iconOnly onPress={pausePomodoro} />
        ) : (
          <Btn title={timer.status === "paused" ? "Resume" : "Start " + phaseTitles[timer.phase].toLowerCase()} icon="play" iconOnly primary onPress={startPomodoro} />
        )}
      </View>
    </View>
  );
}

export function PomodoroInsights() {
  const today = dayKey(useNow());
  const rows = useHub((s) => s.rows);
  const week = useMemo(() => focusWeek(selectPomodoro(rows).sessions, today, dayOf), [rows, today]);
  return (
    <WeekChart
      days={week.days}
      total={week.total}
      title="Focus rounds"
      noun="focus rounds"
      open={{ label: "Open Pomodoro", href: "/pomodoro" }}
    />
  );
}

const styles = StyleSheet.create({
  pills: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  timer: { alignItems: "center", gap: spacing.sm, paddingVertical: spacing.md },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, justifyContent: "center" },
  primary: { minWidth: 168 },
  toggle: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  goal: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  session: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingTop: spacing.sm },
  widgetHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.xs,
  },
  card: {
    borderWidth: 1,
    borderRadius: layout.radius,
    padding: spacing.lg,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
});
