import { useMemo } from "react";
import { ProgressMeter } from "../wellbeing/ui";
import { router } from "expo-router";
import { useHub } from "../hub/storage";
import { Btn, Label, Panel, Row, useNow } from "../hub/ui";
import { dayKey } from "../reminders/model";
import { logWater } from "./actions";
import { hydrationHistory, preferences, volume } from "./hydration";
import { summarizeWater } from "./model";
import { WaterReport } from "./report";

export function WaterInsights() {
  const today = dayKey(useNow());
  const rows = useHub((s) => s.rows);
  const history = useMemo(() => hydrationHistory(rows, today), [rows, today]);
  return (
    <WaterReport
      insight
      today={today}
      days={history.days}
      unit={preferences(rows).unit}
    />
  );
}

export function WaterWidget() {
  const today = dayKey(useNow());
  const rows = useHub((s) => s.rows);
  const data = useMemo(() => summarizeWater(rows, today), [rows, today]);
  const { unit } = preferences(rows);
  return (
    <Panel title="Water today">
      <Label bold>
        {volume(data.todayMl, unit)} {unit}
      </Label>
      {data.goal !== null && <ProgressMeter label="Daily hydration goal" value={data.todayMl / data.goal} />}
      {data.goal !== null && (
        <Label small>
          {data.todayMl >= data.goal
            ? "Goal reached"
            : volume(data.goal - data.todayMl, unit) +
              " " +
              unit +
              " to go"}{" "}
          · {volume(data.goal, unit)} {unit} daily goal
        </Label>
      )}
      <Row>
        <Btn
          title={"Log " + volume(250, unit) + " " + unit}
          icon="plus"
          onPress={() => logWater(250)}
        />
        <Btn title="Open tracker" quiet onPress={() => router.push("/water")} />
      </Row>
    </Panel>
  );
}
