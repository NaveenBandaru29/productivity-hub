import { Icon } from "../hub/icons";
import { formatDate } from "../hub/format-date";
import { fonts, layout, shadow, spacing, typography } from "../hub/design";
import { formatTime } from "../hub/format-time";
import { SwipeToDelete } from "./swipe-to-delete";
import { TaskCheck } from "./check";
import { WeekChart } from "./week-chart";
import { Touch, Reveal } from "../hub/motion";
import { CalendarSwipe } from "../hub/gestures";
import React, { useMemo, useState } from "react";
import { StyleSheet, View, Text } from "react-native";
import { router } from "expo-router";
import { settings, useHub, useTimeFormat } from "../hub/storage";
import { selectReminders } from "./records";
import {
  Add,
  Btn,
  EmptyState,
  Label,
  Page,
  Panel,
  Row,
  useColors,
  useNow,
} from "../hub/ui";
import {
  Item,
  dayKey,
  itemsOn,
  localDay,
  shiftDay,
  matches,
  scheduledDays,
} from "./model";
import { toggle } from "./actions";
export function add(date: string) {
  router.push({ pathname: "/edit", params: { date } });
}
export function List({
  items,
  today,
  swipeToDelete = false,
}: {
  items: Item[];
  today: string;
  swipeToDelete?: boolean;
}) {
  const c = useColors();
  const timeFormat = useTimeFormat();
  if (!items.length)
    return (
      <EmptyState
        compact
        icon="calendar"
        title="No reminders for this day."
        description="Tap Add reminder to plan one."
      />
    );
  return (
    <View>
      {items.map((i) => {
        const complete = !!i.event?.completed;
        const status = i.missed
          ? "Missed"
          : !complete && i.details.date < today
            ? "Overdue · " + formatDate(i.details.date)
            : "";
        const row = (
          <Reveal
            key={i.key}
            style={{
              backgroundColor: "transparent",
              borderBottomWidth: StyleSheet.hairlineWidth,
              borderColor: c.border,
              minHeight: 64,
              flexDirection: "row",
              alignItems: "center",
              gap: spacing.sm,
            }}
          >
            <TaskCheck
              checked={complete}
              label={i.details.title}
              onPress={() => toggle(i)}
            />
            <Touch
              accessibilityRole="button"
              accessibilityLabel={"Edit " + i.details.title}
              onPress={() =>
                router.push({
                  pathname: "/edit",
                  params: { series: i.series.id, original: i.original },
                })
              }
              style={{
                flex: 1,
                minWidth: 0,
                paddingVertical: spacing.md,
                gap: spacing.xs,
              }}
            >
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
              >
                {i.details.star && (
                  <Icon name="star" size={15} color={c.accent} filled />
                )}
                <Text
                  style={{
                    flexShrink: 1,
                    ...typography.bodyStrong,
                    color: complete ? c.muted : c.fg,
                    textDecorationLine: complete ? "line-through" : "none",
                  }}
                >
                  {i.details.title}
                </Text>
              </View>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  flexWrap: "wrap",
                  columnGap: 10,
                  rowGap: 4,
                }}
              >
                <View
                  style={{ flexDirection: "row", alignItems: "center", gap: 4 }}
                >
                  <Icon
                    name={i.details.time ? "time" : "light"}
                    size={13}
                    color={c.muted}
                  />
                  <Text
                    style={{
                      color: c.muted,
                      fontSize: 13,
                      fontVariant: ["tabular-nums"],
                    }}
                  >
                    {i.details.time
                      ? formatTime(i.details.time, timeFormat)
                      : "All day"}
                  </Text>
                </View>
                {i.series.rule.kind !== "once" && (
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 4,
                    }}
                  >
                    <Icon name="repeat" size={13} color={c.muted} />
                    <Text
                      style={{
                        color: c.muted,
                        fontSize: 13,
                        textTransform: "capitalize",
                      }}
                    >
                      {i.series.rule.kind}
                    </Text>
                  </View>
                )}
                {!!status && (
                  <Text
                    style={{ color: c.danger, ...typography.label, fontSize: 13 }}
                  >
                    {status}
                  </Text>
                )}
              </View>
              {!!i.details.note && (
                <Text
                  numberOfLines={1}
                  style={{ color: c.muted, fontSize: 14 }}
                >
                  {i.details.note}
                </Text>
              )}
            </Touch>
            <View pointerEvents="none" style={{ marginEnd: 2 }}>
              <Icon name="next" size={15} color={c.muted} />
            </View>
          </Reveal>
        );
        return swipeToDelete ? (
          <SwipeToDelete key={i.key} item={i}>
            {row}
          </SwipeToDelete>
        ) : (
          row
        );
      })}
    </View>
  );
}
export function TodayWidget() {
  const rows = useHub((s) => s.rows),
    now = useNow(),
    today = dayKey(now);
  const items = itemsOn(
    selectReminders(rows),
    today,
    today,
    now,
    settings(rows).morning,
  );
  return (
    <Panel title="Today's reminders">
      <List items={items} today={today} swipeToDelete />
    </Panel>
  );
}
export function ReminderShortcuts() {
  return (
    <Panel title="Shortcuts">
      <Row>
        <Btn
          icon="calendar"
          title="Open Reminders"
          onPress={() => router.push("/reminders")}
        />
        <Btn
          primary
          icon="plus"
          title="Add reminder"
          onPress={() => add(dayKey(new Date()))}
        />
      </Row>
    </Panel>
  );
}
export function CompletionInsights() {
  const rows = useHub((s) => s.rows),
    now = useNow(),
    today = dayKey(now);
  const d = selectReminders(rows),
    start = shiftDay(today, -6);
  const completed = [...d.events.values()].filter(
    (e) =>
      e.completed &&
      !e.removed &&
      d.series.some((s) => s.id === e.series && matches(s, e.original)),
  );
  const week = completed.filter((e) => {
    const day = dayKey(new Date(e.completed!));
    return day >= start && day <= today;
  });
  return (
    <WeekChart
      days={Array.from({ length: 7 }, (_, i) => {
        const date = shiftDay(start, i);
        return {
          date,
          count: week.filter((e) => dayKey(new Date(e.completed!)) === date)
            .length,
        };
      })}
      total={completed.length}
    />
  );
}
export function CalendarScreen() {
  const now = useNow(),
    today = dayKey(now),
    rows = useHub((s) => s.rows),
    c = useColors();
  const [selected, select] = useState(today),
    [month, expand] = useState(false),
    [filter, setFilter] = useState<string | null>(null);
  const d = localDay(selected),
    first = month
      ? dayKey(new Date(d.getFullYear(), d.getMonth(), 1))
      : selected;
  const start = shiftDay(first, -((localDay(first).getDay() + 6) % 7));
  const days = month
    ? Math.ceil(
        (((localDay(first).getDay() + 6) % 7) +
          new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()) /
          7,
      ) * 7
    : 7;
  function move(n: number) {
    select(
      month
        ? dayKey(new Date(d.getFullYear(), d.getMonth() + n, 1))
        : shiftDay(selected, n * 7),
    );
  }
  const lists = rows.filter((r) => r.kind === "reminders.list" && !r.deleted),
    source = useMemo(() => selectReminders(rows), [rows]);
  const marked = useMemo(
    () => (month ? scheduledDays(source, start, days, filter) : null),
    [month, source, start, days, filter],
  );
  const dayItems = itemsOn(
    source,
    selected,
    today,
    now,
    settings(rows).morning,
  ).filter((i) => !filter || i.details.list === filter);
  const open = dayItems.filter((i) => !i.event?.completed).length;
  return (
    <Page
      title="Reminders"
      eyebrow={
        month
          ? "Month view"
          : now.toLocaleDateString(undefined, { month: "long", year: "numeric" })
      }
      onBack={() => {
        if (router.canGoBack()) router.back();
        else router.replace("/apps");
      }}
      footer={<Add onPress={() => add(selected)} />}
    >
      <View
        style={[
          styles.calendar,
          {
            backgroundColor: c.surface,
            borderColor: c.border,
            boxShadow: shadow.card,
          },
        ]}
      >
        <View style={styles.calendarTools}>
          <View style={styles.calendarPaging}>
            <Btn
              quiet
              hint={month ? "Previous month" : "Previous week"}
              title="Previous"
              icon="previous"
              iconOnly
              onPress={() => move(-1)}
            />
            <Touch
              accessibilityRole="button"
              accessibilityLabel={
                month ? "Show week view" : "Show month view"
              }
              accessibilityState={{ expanded: month }}
              onPress={() => expand(!month)}
              style={styles.monthButton}
            >
              <Text style={[typography.subheading, { color: c.fg }]}>
                {d.toLocaleDateString(undefined, {
                  month: "long",
                  year: "numeric",
                })}
              </Text>
              <Icon name={month ? "up" : "down"} size={15} color={c.muted} />
            </Touch>
            <Btn
              quiet
              hint={month ? "Next month" : "Next week"}
              title="Next"
              icon="next"
              iconOnly
              onPress={() => move(1)}
            />
          </View>
          <Btn
            quiet
            title="Today"
            icon="calendar"
            onPress={() => {
              select(today);
              expand(false);
            }}
          />
        </View>
        <CalendarSwipe onPage={move}>
          <Reveal
            key={start + String(month)}
            style={{ flexDirection: "row", flexWrap: "wrap" }}
          >
            {month &&
              Array.from({ length: 7 }, (_, i) => (
                <Text
                  key={"weekday-" + i}
                  style={{
                    width: "14.28%",
                    textAlign: "center",
                    color: c.muted,
                    fontSize: 11,
                    letterSpacing: 0.4,
                    textTransform: "uppercase",
                    paddingVertical: 6,
                  }}
                >
                  {localDay(shiftDay(start, i)).toLocaleDateString(undefined, {
                    weekday: "short",
                  })}
                </Text>
              ))}
            {Array.from({ length: days }, (_, i) => {
              const k = shiftDay(start, i),
                dt = localDay(k),
                on = k === selected;
              const inMonth = !month || dt.getMonth() === d.getMonth();
              return (
                <Touch
                  key={k}
                  accessibilityRole="button"
                  feedback
                  accessibilityLabel={formatDate(k)}
                  accessibilityHint={
                    [k === today && "Today", marked?.has(k) && "Has reminders"]
                      .filter(Boolean)
                      .join(". ") || undefined
                  }
                  accessibilityState={{ selected: on }}
                  onPress={() => select(k)}
                  style={{
                    width: "14.28%",
                    paddingVertical: spacing.sm,
                    alignItems: "center",
                    justifyContent: "center",
                    minHeight: month ? 46 : 58,
                    borderWidth: k === today && !on ? 1.5 : 0,
                    borderColor: c.accent,
                    borderRadius: 14,
                    backgroundColor: on
                      ? c.accentFill
                      : k === today
                        ? c.wash
                        : "transparent",
                  }}
                >
                  {!month && (
                    <Text
                      style={{
                        color: on ? c.onAccent : c.muted,
                        fontSize: 10,
                        letterSpacing: 0.5,
                        textTransform: "uppercase",
                      }}
                    >
                      {dt.toLocaleDateString(undefined, { weekday: "narrow" })}
                    </Text>
                  )}
                  <Text
                    style={{
                      color: on
                        ? c.onAccent
                        : inMonth
                          ? c.fg
                          : c.muted,
                      fontSize: 16,
                      fontFamily: on || k === today ? fonts.bold : fonts.medium,
                      fontVariant: ["tabular-nums"],
                    }}
                  >
                    {dt.getDate()}
                  </Text>
                  {marked?.has(k) && (
                    <View
                      testID={"reminder-dot-" + k}
                      style={{
                        position: "absolute",
                        bottom: 5,
                        width: 4,
                        height: 4,
                        borderRadius: 2,
                        backgroundColor: on ? c.onAccent : c.accent,
                      }}
                    />
                  )}
                </Touch>
              );
            })}
          </Reveal>
        </CalendarSwipe>
      </View>

      <View style={styles.dayHeader}>
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <Text accessibilityRole="header" style={[typography.section, { color: c.fg }]}>
            {formatDate(selected)}
          </Text>
          <Text style={[typography.caption, { color: c.muted }]}>
            {dayItems.length
              ? open + " open · " + (dayItems.length - open) + " done"
              : "Nothing scheduled"}
          </Text>
        </View>
        {selected !== today && (
          <Btn title="Go to today" quiet onPress={() => select(today)} />
        )}
      </View>

      {lists.length > 0 && (
        <Row>
          <Btn
            title="All lists"
            selected={!filter}
            onPress={() => setFilter(null)}
          />
          {lists.map(
            (r) =>
              r.kind === "reminders.list" && (
                <Btn
                  key={r.id}
                  title={r.value.name}
                  selected={filter === r.id}
                  onPress={() => setFilter(r.id)}
                />
              ),
          )}
        </Row>
      )}

      <View
        style={[
          styles.dayList,
          { backgroundColor: c.surface, borderColor: c.border },
        ]}
      >
        <List items={dayItems} today={today} swipeToDelete />
      </View>

      <Panel plain>
        <Label small>
          Swipe a reminder to delete it. Hold nothing back: every change stays
          on this device.
        </Label>
      </Panel>
    </Page>
  );
}

const styles = StyleSheet.create({
  calendar: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: layout.radius,
    padding: spacing.md,
    gap: spacing.sm,
  },
  calendarTools: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.xs,
    flexWrap: "wrap",
  },
  calendarPaging: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    flex: 1,
    minWidth: 0,
  },
  monthButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    minHeight: 44,
    paddingHorizontal: spacing.sm,
    borderRadius: 12,
  },
  dayHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  dayList: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: layout.radius,
    paddingHorizontal: spacing.lg,
  },
});
