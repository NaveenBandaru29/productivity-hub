import { useTodayAgenda } from "./today-agenda";
import { SymbolIcon } from "../hub/symbols";
import { HeaderControl } from "./reminder-controls";
import { mixColor } from "../hub/accent";
import { formatDate } from "../hub/format-date";
import { fonts, layout, spacing, typography } from "../hub/design";
import { formatTime } from "../hub/format-time";
import { SwipeToDelete } from "./swipe-to-delete";
import { TaskCheck } from "./check";
import { WeekChart } from "./week-chart";
import { Touch, Reveal } from "../hub/motion";
import { CalendarDates } from "./calendar-dates";
import React, { useMemo, useState } from "react";
import { StyleSheet, View, Text, useWindowDimensions } from "react-native";
import { router } from "expo-router";
import { settings, useHub, useTimeFormat } from "../hub/storage";
import { selectReminders } from "./records";
import { Add, Btn, EmptyState, Page, Row, useColors, useNow } from "../hub/ui";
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
  compact = false,
}: {
  items: Item[];
  today: string;
  swipeToDelete?: boolean;
  compact?: boolean;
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
      {items.map((i, index) => {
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
              backgroundColor:
                complete && !compact
                  ? mixColor(c.surface, c.wash, 0.5)
                  : "transparent",
              borderTopWidth: index > 0 ? 1 : 0,
              paddingStart: 4,
              paddingEnd: spacing.lg,
              borderColor: c.divider,
              minHeight: 61,
              flexDirection: "row",
              alignItems: "center",
            }}
          >
            <TaskCheck
              compact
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
                gap: 0,
              }}
            >
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 4 }}
              >
                {i.details.star && (
                  <SymbolIcon name="star" size={15} color={c.accent} />
                )}
                <Text
                  style={{
                    flexShrink: 1,
                    ...typography.button,
                    fontFamily: complete ? fonts.regular : fonts.semibold,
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
                  {i.details.time ? (
                    <SymbolIcon name="clock" size={13} color={c.muted} />
                  ) : (
                    <SymbolIcon name="sun" size={13} color={c.muted} />
                  )}
                  <Text
                    style={{
                      color: c.muted,
                      ...typography.caption,
                      fontSize: 12,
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
                    <SymbolIcon name="repeat" size={13} color={c.muted} />
                    <Text
                      style={{
                        color: c.muted,
                        ...typography.caption,
                        textTransform: "capitalize",
                      }}
                    >
                      {i.series.rule.kind}
                    </Text>
                  </View>
                )}
                {!!status && (
                  <Text
                    style={{
                      color: c.danger,
                      ...typography.label,
                      fontSize: 13,
                    }}
                  >
                    {status}
                  </Text>
                )}
              </View>
              {!!i.details.note && (
                <Text
                  numberOfLines={1}
                  style={{ color: c.muted, ...typography.caption }}
                >
                  {i.details.note}
                </Text>
              )}
            </Touch>
            <View pointerEvents="none">
              <SymbolIcon name="next" size={18} color={c.muted} />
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
  const c = useColors();
  const { items, today, open } = useTodayAgenda();
  return (
    <View style={{ gap: spacing.sm }}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          paddingHorizontal: spacing.xs,
        }}
      >
        <Text style={[typography.eyebrow, { color: c.muted }]}>YOUR DAY</Text>
        <Touch
          accessibilityRole="button"
          accessibilityLabel="See all reminders"
          onPress={() => router.push("/reminders")}
          hitSlop={{ top: 12, bottom: 8, left: 8, right: 4 }}
        >
          <Text style={[typography.label, { color: c.accent }]}>See all</Text>
        </Touch>
      </View>
      <View
        style={{
          borderWidth: 1,
          borderRadius: layout.radius,
          borderColor: c.border,
          backgroundColor: c.surface,
          overflow: "hidden",
        }}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: spacing.sm,
            flexWrap: "wrap",
            paddingHorizontal: spacing.lg,
            paddingVertical: spacing.md,
            borderBottomWidth: 1,
            borderColor: c.divider,
          }}
        >
          <Text
            accessibilityRole="header"
            style={[typography.subheading, { color: c.fg }]}
          >
            {"Today's reminders"}
          </Text>
          <View
            style={{
              paddingHorizontal: spacing.sm,
              paddingVertical: 2,
              borderRadius: 999,
              backgroundColor: c.wash,
            }}
          >
            <Text style={[typography.label, { color: c.muted }]}>
              {open} open
            </Text>
          </View>
        </View>
        {items.length ? (
          <List items={items} today={today} compact swipeToDelete />
        ) : (
          <View style={{ padding: spacing.lg, gap: spacing.sm }}>
            <Text style={[typography.body, { color: c.muted }]}>
              No reminders for this day.
            </Text>
            <Btn title="Add reminder" icon="plus" onPress={() => add(today)} />
          </View>
        )}
      </View>
    </View>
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
  const { width, fontScale } = useWindowDimensions();
  const wide = width / fontScale >= layout.tablet;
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

  const monthLabel = d.toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
  });
  function toggleView() {
    expand(!month);
  }
  return (
    <Page
      compact
      title="Reminders"
      eyebrow={month ? "Month view" : monthLabel}
      onBack={() =>
        router.canGoBack() ? router.back() : router.replace("/apps")
      }
      headerAction={
        <HeaderControl
          icon={month ? "listView" : "gridView"}
          label={month ? "Show week view" : "Show month view"}
          expanded={month}
          onPress={toggleView}
        />
      }
      footer={<Add onPress={() => add(selected)} />}
    >
      <View style={[styles.content, wide && styles.wide]}>
        <View style={[styles.calendar, wide && styles.pane]}>
          <View style={styles.toolbar}>
            <View style={styles.paging}>
              <Touch
                accessibilityRole="button"
                tooltip
                accessibilityLabel={month ? "Previous month" : "Previous week"}
                onPress={() => move(-1)}
                style={styles.arrow}
              >
                <SymbolIcon name="previous" size={18} color={c.muted} />
              </Touch>
              <Touch
                accessibilityRole="button"
                accessibilityLabel={monthLabel}
                accessibilityHint={month ? "Show week view" : "Show month view"}
                accessibilityState={{ expanded: month }}
                onPress={toggleView}
                style={styles.monthButton}
              >
                <Text style={[typography.subheading, { color: c.fg }]}>
                  {monthLabel}
                </Text>
              </Touch>
              <Touch
                accessibilityRole="button"
                tooltip
                accessibilityLabel={month ? "Next month" : "Next week"}
                onPress={() => move(1)}
                style={styles.arrow}
              >
                <SymbolIcon name="next" size={18} color={c.muted} />
              </Touch>
            </View>
            <Touch
              accessibilityRole="button"
              accessibilityLabel="Today"
              feedback
              onPress={() => {
                select(today);
                expand(false);
              }}
              style={styles.monthButton}
            >
              <View
                style={[
                  styles.today,
                  { borderColor: c.border, backgroundColor: c.surface },
                ]}
              >
                <SymbolIcon name="today" size={15} color={c.fg} />
                <Text style={[typography.label, { color: c.fg }]}>Today</Text>
              </View>
            </Touch>
          </View>
          <CalendarDates
            start={start}
            days={days}
            month={month}
            selected={selected}
            today={today}
            marked={marked}
            onSelect={select}
            onPage={move}
          />
        </View>
        <View style={[styles.agenda, wide && styles.pane]}>
          <View style={styles.summary}>
            <Text
              accessibilityRole="header"
              style={[styles.dateTitle, { color: c.fg }]}
            >
              {formatDate(selected)}
            </Text>
            {selected !== today && month && (
              <Touch
                accessibilityRole="button"
                tooltip
                accessibilityLabel="Go to today"
                accessibilityHint="Stay in month view"
                onPress={() => select(today)}
                style={{
                  width: 44,
                  height: 44,
                  marginVertical: -10,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <SymbolIcon name="today" size={18} color={c.accent} />
              </Touch>
            )}
            <Text style={[typography.caption, { color: c.muted }]}>
              {dayItems.length
                ? open + " open · " + (dayItems.length - open) + " done"
                : "Nothing scheduled"}
            </Text>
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
              styles.surface,
              { borderColor: c.border, backgroundColor: c.surface },
            ]}
          >
            <List items={dayItems} today={today} swipeToDelete />
          </View>
          {dayItems.length > 0 && (
            <Text
              style={[
                typography.caption,
                { color: c.muted, paddingHorizontal: spacing.xs },
              ]}
            >
              Swipe left to reveal Delete.
            </Text>
          )}
        </View>
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg },
  wide: { flexDirection: "row", alignItems: "flex-start", gap: spacing.xl },
  pane: { flex: 1, minWidth: 0 },
  calendar: { gap: spacing.xs },
  toolbar: {
    marginTop: -12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    columnGap: spacing.xs,
  },
  paging: {
    flexDirection: "row",
    alignItems: "center",
    marginStart: -6,
    maxWidth: "100%",
  },
  arrow: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  monthButton: { minHeight: 44, justifyContent: "center", flexShrink: 1 },
  today: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 20,
    borderWidth: 1,
  },
  surface: { borderWidth: 1, borderRadius: layout.radius, overflow: "hidden" },
  agenda: { gap: spacing.md },
  summary: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
    paddingHorizontal: spacing.xs,
    flexWrap: "wrap",
  },
  dateTitle: { fontFamily: fonts.display, fontSize: 18, lineHeight: 24 },
});
