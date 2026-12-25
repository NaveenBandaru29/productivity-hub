import { StyleSheet, Text, View } from "react-native";
import { fonts, spacing, typography } from "../hub/design";
import { formatDate } from "../hub/format-date";
import { useColors } from "../hub/theme";
import { localDay } from "../reminders/model";
import { formatSteps, shortSteps, type StepSummary } from "./model";

const plot = 132;
// Seven columns share a 320 pt phone, so labels stop growing before they collide.
const cap = 1.2;

/** Seven days, oldest first, against a dashed line at the daily goal. */
export function WeekChart({ data }: { data: StepSummary }) {
  const c = useColors();
  const max = Math.max(data.goal, ...data.week.map((d) => d.steps ?? 0));
  const last = data.week.length - 1;
  return (
    <View style={styles.chart}>
      <View
        pointerEvents="none"
        style={[
          styles.goal,
          { top: 20 + plot * (1 - data.goal / max), borderColor: c.muted },
        ]}
      />
      {data.week.map(({ day, steps }, i) => {
        const reached = (steps ?? 0) >= data.goal;
        return (
          <View
            key={day}
            accessible
            accessibilityLabel={
              (i === last ? "Today, " : "") +
              formatDate(day) +
              ", " +
              (steps === null
                ? "not counted"
                : formatSteps(steps) +
                  " steps" +
                  (reached ? ", goal reached" : ""))
            }
            style={styles.column}
          >
            <Text
              numberOfLines={1}
              maxFontSizeMultiplier={cap}
              style={[styles.value, { color: c.fg }]}
            >
              {steps === null ? "–" : shortSteps(steps)}
            </Text>
            <View style={styles.plot}>
              <View
                style={[
                  styles.bar,
                  steps === null
                    ? { height: 4, backgroundColor: c.track }
                    : {
                        height: Math.max(4, (plot * steps) / max),
                        backgroundColor: c.accent,
                        opacity: reached ? 1 : 0.65,
                      },
                ]}
              />
            </View>
            <Text
              numberOfLines={1}
              maxFontSizeMultiplier={cap}
              style={[
                styles.value,
                i === last && { fontFamily: fonts.semibold },
                { color: i === last ? c.fg : c.muted },
              ]}
            >
              {localDay(day).toLocaleDateString(undefined, {
                weekday: "short",
              })}
            </Text>
          </View>
        );
      })}
    </View>
  );
}
const styles = StyleSheet.create({
  chart: { flexDirection: "row", gap: spacing.xs },
  goal: {
    position: "absolute",
    start: 0,
    end: 0,
    borderTopWidth: 1,
    borderStyle: "dashed",
  },
  column: { flex: 1, minWidth: 0, alignItems: "center" },
  value: {
    ...typography.numeric,
    fontSize: 12,
    lineHeight: 20,
    textAlign: "center",
  },
  plot: { height: plot, alignSelf: "stretch", justifyContent: "flex-end", alignItems: "center" },
  bar: { width: "62%", maxWidth: 36, borderRadius: 6 },
});
