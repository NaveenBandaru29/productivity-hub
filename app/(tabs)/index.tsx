import { TodayAgenda } from "../../src/reminders/today-agenda";
import { ClockStamp, greetingFor } from "../../src/hub/art";
import { GoalBurst } from "../../src/hub/illustrations";
import { SkyDay } from "../../src/hub/sky";
import { DayOverview, type DayMetric } from "../../src/hub/day-overview";
import { reconcile } from "../../src/hub/module-notifications";
import { Reveal } from "../../src/hub/motion";
import React from "react";
import { router } from "expo-router";
import { View, useWindowDimensions } from "react-native";
import { layout, spacing } from "../../src/hub/design";
import { GettingStarted, useGettingStarted } from "../../src/hub/getting-started";
import { HomeShortcuts } from "../../src/hub/home-shortcuts";
import { initialize, settings, useHub } from "../../src/hub/storage";
import { modules, widgets } from "../../src/hub/registry";
import { Btn, Label, Page, Panel, Row, useNow } from "../../src/hub/ui";
import { completionStreak, dayKey, itemsOn } from "../../src/reminders/model";
import { selectReminders } from "../../src/reminders/records";
import { summarizeWater } from "../../src/water/model";
import { preferences, volume } from "../../src/water/hydration";
import { selectFocus } from "../../src/wellbeing/focus-model";

export default function Home() {
  const { width, fontScale } = useWindowDimensions();
  const wide = width / fontScale >= layout.tablet;
  const rows = useHub((s) => s.rows);
  const { dashboard, morning } = settings(rows);
  const now = useNow();
  const start = useGettingStarted();
  const today = dayKey(now);
  const compact = width / fontScale < 420;
  const dateLabel = now.toLocaleDateString(
    undefined,
    compact
      ? { weekday: "short", month: "short", day: "numeric" }
      : { weekday: "long", month: "long", day: "numeric" },
  );

  const reminders = selectReminders(rows);
  const items = itemsOn(reminders, today, today, now, morning);
  const streak = completionStreak(reminders, today);
  const done = items.filter((item) => !!item.event?.completed).length;
  const water = summarizeWater(rows, today);
  const unit = preferences(rows).unit;
  const focusMinutes = selectFocus(rows)
    .sessions.filter(
      (s) => s.status === "completed" && dayKey(new Date(s.endAt)) === today,
    )
    .reduce((total, s) => total + Math.round((s.endAt - s.startAt) / 60000), 0);

  const metrics: DayMetric[] = [];
  if (water.goal)
    metrics.push({
      key: "water",
      icon: "water",
      label: "Water",
      progress: water.todayMl / water.goal,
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
      streak,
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

  const visible = dashboard.widgets.filter(
    (id) =>
      !(
        dashboard.hidden.includes(id) &&
        modules.some((m) => m.shortcuts.some((s) => s.id === id))
      ),
  );
  return (
    <Page
      scene="home"
      sceneProgress={progress}
      title="Today"
      eyebrow={dateLabel + " · " + greetingFor(now.getHours())}
      titleAction={<ClockStamp now={now} />}
      hero={
        <View>
          <GoalBurst reached={progress !== null && progress >= 1} />
          <SkyDay progress={progress} headline={headline} detail={detail} />
        </View>
      }
      onRefresh={async () => {
        await initialize();
        await reconcile();
      }}
    >
      {start.open && <GettingStarted onDismiss={start.dismiss} />}
      <DayOverview metrics={metrics} />
      <TodayAgenda.Provider value={{ today, items, open: items.length - done }}>
        {visible.length > 0 ? (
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
        {!visible.includes("reminders.shortcuts") && (
          <HomeShortcuts includeReminders={false} />
        )}
      </TodayAgenda.Provider>
    </Page>
  );
}
