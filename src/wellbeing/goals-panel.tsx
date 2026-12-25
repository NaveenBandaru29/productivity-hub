import { CountText } from "../hub/count-text";
import { ActionSheet, SheetField } from "../hub/action-sheet";
import React, { useState } from "react";
import { Text, View } from "react-native";
import { Icon } from "../hub/icons";
import { spacing, typography } from "../hub/design";
import { randomUUID } from "expo-crypto";
import { Label, Row, useNow, useColors } from "../hub/ui";
import { useHub, mutateRows } from "../hub/storage";
import type { Row as StoredRow } from "../hub/backup";
import { formatDate } from "../hub/format-date";
import { dayKey, shiftDay } from "../reminders/model";
import { useWellbeingUsage } from "./usage-context";
import { duration, periodDates } from "./reports";
import { CoverageNote } from "./reports-panels";
import {
  Btn,
  Panel,
  Disclosure,
  CardHeading,
  ProgressMeter,
  StatusRow,
} from "./ui";
import { usePopup } from "../hub/popup";
import { budgetHistory, goalProgress, goalSchema, type Goal } from "./goals";
import { completedFocusCount } from "./focus-model";

function allGoals(rows: StoredRow[]) {
  return rows.flatMap((row) =>
    row.kind === "wellbeing.goal" && !row.deleted ? [row.value] : [],
  );
}
function goalRow(value: Goal, deleted = false): StoredRow {
  return { kind: "wellbeing.goal", id: value.id, value, updated: 0, deleted };
}
function GoalBudget({ period }: { period: Goal["period"] }) {
  const rows = useHub((s) => s.rows);
  const { days } = useWellbeingUsage();
  const today = dayKey(useNow());
  const daily = period === "daily";
  const dates = periodDates(daily ? "today" : "week", today);
  const goals = allGoals(rows);
  const active = goals
    .filter(
      (g) =>
        g.period === period &&
        g.startDate <= today &&
        (!g.endDate || g.endDate >= today),
    )
    .sort((a, b) => b.startDate.localeCompare(a.startDate))[0];
  const { history, streak } = budgetHistory(goals, period, days, today);
  const current = active && goalProgress(active, days, today).current;
  const [minutes, setMinutes] = useState<string | null>(null);
  const { confirm } = usePopup();
  const [expanded, setExpanded] = useState(false);
  async function update(value: number | null) {
    const newGoal =
      value === null
        ? null
        : goalSchema.parse({
            id: randomUUID(),
            period,
            minutes: value,
            startDate: today,
          });
    await mutateRows((records) => {
      const changes = allGoals(records)
        .filter(
          (g) => g.period === period && !g.endDate && g.startDate <= today,
        )
        .map((g) =>
          g.startDate === today
            ? goalRow(g, true)
            : goalRow({ ...g, endDate: shiftDay(today, -1) }),
        );
      if (newGoal) changes.push(goalRow(newGoal));
      return changes;
    });
    setMinutes(null);
  }
  return (
    <View style={{ gap: spacing.md }}>
      <CardHeading
        icon={daily ? "time" : "calendar"}
        title={daily ? "Daily screen-time budget" : "Weekly screen-time budget"}
        detail={
          active
            ? undefined
            : daily
              ? "Set an optional budget to track each day."
              : "Set an optional budget to track Monday through Sunday."
        }
      />
      {active && current ? (
        <>
          <Label bold>
            {duration(active.minutes * 60000)} {daily ? "per day" : "per week"}
          </Label>
          {current.observed ? (
            <>
              <Label>
                {duration(current.amountMs)} recorded ·{" "}
                {duration(
                  Math.max(0, active.minutes * 60000 - current.amountMs),
                )}{" "}
                remaining
              </Label>
              <ProgressMeter
                value={current.amountMs / (active.minutes * 60000)}
                label={daily ? "Daily budget used" : "Weekly budget used"}
                warning={current.amountMs >= active.minutes * 60000}
              />
            </>
          ) : (
            <Label small>
              Usage is unavailable for the current {daily ? "day" : "week"}.
            </Label>
          )}
          {current.observed > 0 && current.complete < dates.length && (
            <Label small>Some usage is missing from this period.</Label>
          )}
          {current.observed > 0 && <CoverageNote dates={dates} />}
          <Label>
            <CountText value={streak} /> consecutive {daily ? "completed days" : "completed weeks"}{" "}
            within budget
          </Label>
        </>
      ) : null}

      <Row>
        <Btn
          title={active ? "Edit budget" : "Set budget"}
          icon={active ? "settings" : "plus"}
          onPress={() =>
            setMinutes(String(active?.minutes ?? (daily ? 120 : 840)))
          }
        />
        {active && (
          <Btn
            title="End budget"
            onPress={() =>
              void confirm({
                tone: "danger",
                icon: "delete",
                title: "End this budget?",
                description:
                  "The budget and its target are removed. Measured usage history stays on this device.",
                details: [
                  {
                    label: "Budget",
                    value: daily ? "Daily screen time" : "Weekly screen time",
                  },
                  {
                    label: "Target",
                    value:
                      duration(active.minutes * 60000) +
                      (daily ? " per day" : " per week"),
                  },
                ],
                confirmLabel: "End budget",
                cancelLabel: "Keep budget",
                onConfirm: () => update(null),
              })
            }
          />
        )}
      </Row>
      {minutes !== null && (
        <ActionSheet
          title={daily ? "Daily budget" : "Weekly budget"}
          closeLabel="Close budget"
          onClose={() => setMinutes(null)}
        >
          <SheetField
            label={
              daily ? "Daily budget in minutes" : "Weekly budget in minutes"
            }
            value={minutes}
            onChangeText={setMinutes}
            keyboardType="number-pad"
          />
          <Row>
            <Btn
              title="Save budget"
              primary
              onPress={() => {
                if (
                  !/^\d+$/.test(minutes) ||
                  Number(minutes) < 1 ||
                  Number(minutes) > (daily ? 1440 : 10080)
                )
                  throw new Error(
                    "Enter a budget between 1 and " +
                      (daily ? 1440 : 10080) +
                      " minutes.",
                  );
                return update(Number(minutes));
              }}
            />
            <Btn title="Cancel" onPress={() => setMinutes(null)} />
          </Row>
        </ActionSheet>
      )}
      {history.length > 0 && (
        <View style={{ gap: 8 }}>
          <Label bold>{daily ? "Daily history" : "Weekly history"}</Label>
          {history.slice(0, expanded ? history.length : 5).map((item) => (
            <Label small key={item.date}>
              {formatDate(item.date)} ·{" "}
              {item.outcome === "met"
                ? "Within budget"
                : item.outcome === "missed"
                  ? "Over budget"
                  : "Incomplete coverage"}
              {item.observed ? " · " + duration(item.amountMs) : ""}
            </Label>
          ))}
          {history.length > 5 && (
            <Btn
              title={expanded ? "Show less history" : "Show all history"}
              onPress={() => setExpanded(!expanded)}
            />
          )}
        </View>
      )}
    </View>
  );
}
export function GoalsPanel({ wide = false }: { wide?: boolean }) {
  const rows = useHub((s) => s.rows);
  const { days } = useWellbeingUsage();
  const today = dayKey(useNow());
  const c = useColors();
  const sessions = completedFocusCount(rows);
  const qualifyingDays = budgetHistory(
    allGoals(rows),
    "daily",
    days,
    today,
  ).history.filter((day) => day.outcome === "met").length;
  return (
    <>
      <Panel>
        <CardHeading title="Your progress" icon="insights" />
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
            padding: 10,
            borderRadius: 12,
            backgroundColor: c.wash,
          }}
        >
          <Icon name="check" color={c.success} size={16} />
          <Text
            style={[typography.body, { color: c.fg, fontSize: 14, flex: 1 }]}
          >
            {sessions} completed focus {sessions === 1 ? "session" : "sessions"}
          </Text>
        </View>
        <Label small>
          Budget streaks count finished periods with complete usage coverage.
        </Label>
      </Panel>
      <Panel>
        <View
          style={{ gap: spacing.lg, flexDirection: wide ? "row" : "column" }}
        >
          <View style={wide && { flex: 1, minWidth: 0 }}>
            <GoalBudget period="daily" />
          </View>
          <View
            style={{
              backgroundColor: c.divider,
              ...(wide ? { width: 1 } : { height: 1 }),
            }}
          />
          <View style={wide && { flex: 1, minWidth: 0 }}>
            <GoalBudget period="weekly" />
          </View>
        </View>
      </Panel>
      <Disclosure
        title="Milestones"
        icon="star"
        summary={
          Number(sessions > 0) + Number(qualifyingDays >= 7) + " unlocked"
        }
      >
        <StatusRow
          icon={sessions ? "check" : "time"}
          title="First completed focus session"
          detail={sessions ? "Achieved" : "In progress"}
        />
        <StatusRow
          icon={qualifyingDays >= 7 ? "check" : "calendar"}
          title="Seven complete days within budget"
          detail={
            qualifyingDays >= 7
              ? "Achieved"
              : Math.min(qualifyingDays, 7) + " of 7 days"
          }
        />
        <ProgressMeter
          value={qualifyingDays / 7}
          label="Progress toward seven days within budget"
        />
      </Disclosure>
    </>
  );
}
