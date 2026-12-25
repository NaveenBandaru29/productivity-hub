import { router } from "expo-router";
import { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { CountText } from "../hub/count-text";
import { spacing, typography } from "../hub/design";
import { InsightCard, ReportLink } from "../hub/insight-card";
import { useHub } from "../hub/storage";
import { Btn, Label, Panel, Row, useColors, useNow } from "../hub/ui";
import { dayKey } from "../reminders/model";
import { ProgressMeter } from "../wellbeing/ui";
import { formatSteps, summarizeSteps, type StepSummary } from "./model";
import { useStepStatus } from "./tracking";
import { WeekChart } from "./week-chart";

export function useSteps() {
  const today = dayKey(useNow());
  const rows = useHub((s) => s.rows);
  return useMemo(() => summarizeSteps(rows, today), [rows, today]);
}

export function StepWeek({
  data,
  chartOnly = false,
}: {
  data: StepSummary;
  /** Set where the average and goal are already on screen. */
  chartOnly?: boolean;
}) {
  const c = useColors();
  return (
    <>
      {!chartOnly && (
        <View style={styles.summary}>
          <View>
            <Label small>Daily average</Label>
            {data.average === null ? (
              <Text style={[typography.metric, { color: c.fg }]}>–</Text>
            ) : (
              <CountText
                value={data.average}
                format={formatSteps}
                style={[typography.metric, { color: c.fg }]}
              />
            )}
          </View>
          <View>
            <Label small>Goal reached</Label>
            <Label bold>{data.goalDays} of 7 days</Label>
          </View>
        </View>
      )}
      <WeekChart data={data} />
      <Label small>
        {data.counted
          ? "The dashed line is your goal of " + formatSteps(data.goal) + " steps."
          : "Your first counted day will show here."}
      </Label>
    </>
  );
}

export function StepInsights() {
  const data = useSteps();
  return (
    <InsightCard>
      <ReportLink
        icon="steps"
        title="Weekly steps"
        label="Open step tracker"
        onPress={() => router.push("/steps")}
      />
      <StepWeek data={data} chartOnly />
    </InsightCard>
  );
}

export function StepWidget() {
  const data = useSteps();
  const status = useStepStatus((s) => s.status);
  // Without counting, a zero would read as a day spent sitting still.
  const waiting = status === "off" || status === "denied";
  return (
    <Panel title="Steps today">
      {waiting ? (
        <Label>Step counting is off.</Label>
      ) : (
        <>
          <Label bold>{formatSteps(data.today)} steps</Label>
          <ProgressMeter
            label="Daily step goal"
            value={data.today / data.goal}
          />
          <Label small>
            {data.today >= data.goal
              ? "Goal reached"
              : formatSteps(data.goal - data.today) + " to go"}{" "}
            · {formatSteps(data.goal)} daily goal
          </Label>
        </>
      )}
      <Row>
        <Btn
          title={waiting ? "Set up steps" : "Open steps"}
          quiet
          onPress={() => router.push("/steps")}
        />
      </Row>
    </Panel>
  );
}
const styles = StyleSheet.create({
  summary: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: spacing.md,
  },
});
