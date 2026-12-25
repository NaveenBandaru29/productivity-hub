import { StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { fonts, layout, spacing, typography } from "../hub/design";
import { formatDate } from "../hub/format-date";
import { CalendarSwipe } from "../hub/gestures";
import { Reveal, Touch } from "../hub/motion";
import { SymbolIcon } from "../hub/symbols";
import { useColors } from "../hub/theme";
import { localDay, shiftDay } from "./model";

/** Back to today, slim enough to share a line with the month on small phones. */
export function TodayButton({ onPress }: { onPress: () => void }) {
  const c = useColors();
  return (
    <Touch
      accessibilityRole="button"
      accessibilityLabel="Today"
      feedback
      onPress={onPress}
      style={styles.todayTouch}
    >
      <View style={[styles.today, { backgroundColor: c.track }]}>
        <SymbolIcon name="today" size={15} color={c.fg} />
        <Text style={[typography.label, { color: c.fg }]}>Today</Text>
      </View>
    </Touch>
  );
}

export function CalendarDates({
  start,
  days,
  month,
  selected,
  today,
  marked,
  markLabel = "Has reminders",
  onSelect,
  onPage,
}: {
  start: string;
  days: number;
  month: boolean;
  selected: string;
  today: string;
  marked: ReadonlySet<string> | null;
  /** Read out for a marked date. */
  markLabel?: string;
  onSelect: (day: string) => void;
  onPage: (offset: number) => void;
}) {
  const c = useColors();
  const { width, fontScale } = useWindowDimensions();
  return (
    <View
      style={[
        styles.surface,
        styles.dates,
        { backgroundColor: c.surface },
      ]}
    >
      <CalendarSwipe onPage={onPage}>
        <Reveal key={start + String(month)} exit={false}>
          {month && (
            <View style={[styles.weekdays, { borderColor: c.border }]}>
              {Array.from({ length: 7 }, (_, i) => (
                <Text
                  key={i}
                  maxFontSizeMultiplier={1.4}
                  style={[styles.weekday, { color: c.muted }]}
                >
                  {localDay(shiftDay(start, i)).toLocaleDateString(undefined, {
                    weekday: width / fontScale < 320 ? "narrow" : "short",
                  })}
                </Text>
              ))}
            </View>
          )}
          {Array.from({ length: days / 7 }, (_, week) => (
            <View key={week} style={styles.week}>
              {Array.from({ length: 7 }, (_, i) => {
                const k = shiftDay(start, week * 7 + i),
                  dt = localDay(k),
                  on = k === selected,
                  isToday = k === today;
                const outside = month && k.slice(0, 7) !== selected.slice(0, 7);
                const color = on
                  ? c.onSelected
                  : isToday
                    ? c.accent
                    : outside
                      ? c.muted
                      : c.fg;
                return (
                  <Touch
                    key={k}
                    accessibilityRole="button"
                    feedback
                    accessibilityLabel={formatDate(k)}
                    accessibilityHint={
                      [isToday && "Today", marked?.has(k) && markLabel]
                        .filter(Boolean)
                        .join(". ") || undefined
                    }
                    accessibilityState={{ selected: on }}
                    onPress={() => onSelect(k)}
                    style={styles.cell}
                  >
                    <View
                      style={[
                        styles.day,
                        {
                          paddingVertical: month ? 12 : 8,
                          backgroundColor: on
                            ? c.selected
                            : isToday
                              ? c.wash
                              : "transparent",
                          borderColor:
                            isToday && !on ? c.accent : "transparent",
                        },
                      ]}
                    >
                      {!month && (
                        <Text
                          maxFontSizeMultiplier={1.4}
                          style={[
                            typography.eyebrow,
                            { color: on ? c.onSelected : c.muted },
                          ]}
                        >
                          {dt.toLocaleDateString(undefined, {
                            weekday: "narrow",
                          })}
                        </Text>
                      )}
                      <Text
                        maxFontSizeMultiplier={1.5}
                        style={[
                          typography.numeric,
                          { fontSize: 15, lineHeight: 20 },
                          {
                            color,
                            fontFamily:
                              on || isToday ? fonts.bold : fonts.medium,
                          },
                        ]}
                      >
                        {dt.getDate()}
                      </Text>
                      {marked?.has(k) && (
                        <View
                          testID={"reminder-dot-" + k}
                          style={[
                            styles.dot,
                            {
                              backgroundColor: on ? c.onSelected : c.accent,
                            },
                          ]}
                        />
                      )}
                    </View>
                  </Touch>
                );
              })}
            </View>
          ))}
        </Reveal>
      </CalendarSwipe>
    </View>
  );
}
const styles = StyleSheet.create({
  todayTouch: { minHeight: 44, justifyContent: "center", flexShrink: 1 },
  today: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 20,
  },
  surface: { borderCurve: "continuous", borderRadius: layout.radius, overflow: "hidden" },
  dates: { padding: spacing.sm },
  week: { flexDirection: "row" },
  weekdays: {
    flexDirection: "row",
    borderBottomWidth: 1,
    paddingVertical: spacing.md,
    marginBottom: spacing.xs,
  },
  weekday: {
    flex: 1,
    textAlign: "center",
    ...typography.eyebrow,
  },
  cell: { flex: 1, minWidth: 0, justifyContent: "center", minHeight: 46 },
  day: {
    alignItems: "center",
    justifyContent: "center",
    marginHorizontal: 2,
    gap: 4,
    borderRadius: layout.controlRadius,
    borderWidth: 1,
    paddingVertical: 8,
  },
  dot: {
    position: "absolute",
    bottom: 3,
    width: 4,
    height: 4,
    borderRadius: 2,
  },
});
