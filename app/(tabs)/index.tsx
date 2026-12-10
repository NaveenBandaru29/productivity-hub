import { ClockStamp, greetingFor } from "../../src/hub/art";
import { DayOverview, type DayMetric } from "../../src/hub/day-overview";
import { reconcile } from "../../src/hub/module-notifications";
import { Reveal, Touch } from "../../src/hub/motion";
import React from "react";
import { router } from "expo-router";
import { StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { layout, spacing, typography } from "../../src/hub/design";
import { Icon, type IconName } from "../../src/hub/icons";
import { initialize, settings, useHub } from "../../src/hub/storage";
import { modules, widgets } from "../../src/hub/registry";
import {
  Btn,
  IconTile,
  Label,
  Page,
  Panel,
  Row,
  Section,
  useColors,
  useNow,
} from "../../src/hub/ui";
import { completionStreak, dayKey, itemsOn } from "../../src/reminders/model";
import { selectReminders } from "../../src/reminders/records";
import { summarizeWater } from "../../src/water/model";
import { preferences, volume } from "../../src/water/hydration";
import { selectFocus } from "../../src/wellbeing/focus-model";

/**
 * Four things a person reaches for every day. They sit on Home so the most
 * common actions never need a trip through Apps.
 */
const quickActions: {
  key: string;
  icon: IconName;
  label: string;
  hint: string;
  go: (today: string) => void;
}[] = [
  {
    key: "reminder",
    icon: "calendar",
    label: "Add reminder",
    hint: "Plan a reminder for today",
    go: (today) =>
      router.push({ pathname: "/edit", params: { date: today } }),
  },
  {
    key: "water",
    icon: "water",
    label: "Log water",
    hint: "Open the water tracker",
    go: () => router.push("/water"),
  },
  {
    key: "focus",
    icon: "time",
    label: "Start focus",
    hint: "Open the focus timer",
    go: () =>
      router.push({ pathname: "/wellbeing", params: { section: "focus" } }),
  },
  {
    key: "note",
    icon: "note",
    label: "New note",
    hint: "Open a blank note",
    go: () => router.push("/note"),
  },
];

function QuickActions({ today }: { today: string }) {
  const c = useColors();
  return (
    <View style={styles.quickGrid}>
      {quickActions.map((action) => (
        <Touch
          key={action.key}
          accessibilityRole="button"
          accessibilityLabel={action.label}
          accessibilityHint={action.hint}
          onPress={() => action.go(today)}
          style={[
            styles.quick,
            { backgroundColor: c.surface, borderColor: c.border },
          ]}
        >
          <IconTile icon={action.icon} size={36} />
          <Text numberOfLines={1} style={[styles.quickLabel, { color: c.fg }]}>
            {action.label}
          </Text>
          <Icon name="next" size={14} color={c.muted} />
        </Touch>
      ))}
    </View>
  );
}

export default function Home() {
  const { width, fontScale } = useWindowDimensions();
  const wide = width / fontScale >= layout.tablet;
  const rows = useHub((s) => s.rows);
  const p = settings(rows).dashboard;
  const now = useNow();
  const today = dayKey(now);
  const c = useColors();
  const compact = width / fontScale < 420;
  const dateLabel = now.toLocaleDateString(
    undefined,
    compact
      ? { weekday: "short", month: "short", day: "numeric" }
      : { weekday: "long", month: "long", day: "numeric" },
  );

  const reminders = selectReminders(rows);
  const items = itemsOn(reminders, today, today, now, settings(rows).morning);
  const streak = completionStreak(reminders, today);
  const done = items.filter((item) => !!item.event?.completed).length;
  const water = summarizeWater(rows, today);
  const unit = preferences(rows).unit;
  const focusMinutes = selectFocus(rows).sessions
    .filter((s) => s.status === "completed" && dayKey(new Date(s.endAt)) === today)
    .reduce((total, s) => total + Math.round((s.endAt - s.startAt) / 60000), 0);

  const metrics: DayMetric[] = [];
  if (water.goal)
    metrics.push({
      key: "water",
      icon: "water",
      label: "Water",
      value:
        volume(water.todayMl, unit) +
        " / " +
        volume(water.goal, unit) +
        " " +
        unit,
    });
  if (focusMinutes > 0)
    metrics.push({
      key: "focus",
      icon: "time",
      label: "Focused",
      value: focusMinutes + " min",
    });
  if (streak > 1)
    metrics.push({
      key: "streak",
      icon: "star",
      label: "Completion streak",
      value: streak + " days",
    });

  const progress = items.length
    ? done / items.length
    : water.goal
      ? Math.min(1, water.todayMl / water.goal)
      : null;
  const headline = items.length
    ? done + " of " + items.length
    : water.goal
      ? "Hydration"
      : "A clear day";
  const detail = items.length
    ? done === items.length
      ? "Every reminder done."
      : items.length === 1
        ? "reminder for today"
        : "reminders done"
    : water.goal
      ? "of your daily water goal"
      : "Nothing is scheduled yet.";

  const visible = p.widgets.filter(
    (id) =>
      !(
        p.hidden.includes(id) &&
        modules.some((m) => m.shortcuts.some((s) => s.id === id))
      ),
  );
  return (
    <Page
      title="Today"
      eyebrow={dateLabel + " · " + greetingFor(now.getHours())}
      headerAction={<ClockStamp now={now} />}
      onRefresh={async () => {
        await initialize();
        await reconcile();
      }}
    >
      <DayOverview
        progress={progress}
        headline={headline}
        detail={detail}
        metrics={metrics}
      />
      {visible.length > 0 ? (
        <Section title="Your day">
          <View
            style={{
              flexDirection: wide ? "row" : "column",
              flexWrap: wide ? "wrap" : "nowrap",
              gap: spacing.lg,
            }}
          >
            {visible.map((id) => {
              const Widget = widgets.find((w) => w.id === id)?.render;
              const isModuleWidget = modules.some((m) =>
                m.widgets.some((w) => w.id === id),
              );
              return Widget ? (
                <Reveal
                  key={id}
                  style={
                    wide
                      ? {
                          flexGrow: 1,
                          flexBasis: isModuleWidget ? 300 : 280,
                          minWidth: 0,
                        }
                      : undefined
                  }
                >
                  <Widget />
                </Reveal>
              ) : null;
            })}
          </View>
        </Section>
      ) : (
        <Panel title="Nothing pinned yet">
          <Label small>
            Pick the widgets you want to see first thing, and this space fills
            with your day.
          </Label>
          <Row>
            <Btn
              title="Choose widgets"
              icon="settings"
              onPress={() => router.push("/settings/dashboard")}
            />
          </Row>
        </Panel>
      )}
      <Section title="Quick actions">
        <QuickActions today={today} />
        <Text style={[typography.caption, { color: c.muted }]}>
          Everything works offline and stays on this device.
        </Text>
      </Section>
    </Page>
  );
}

const styles = StyleSheet.create({
  quickGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm + 2,
  },
  quick: {
    flexGrow: 1,
    flexBasis: 152,
    minWidth: 0,
    minHeight: 62,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm + 2,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
  },
  quickLabel: {
    ...typography.bodyStrong,
    flex: 1,
    minWidth: 0,
  },
});
