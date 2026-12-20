import { useMemo, useState } from "react";
import { View, useWindowDimensions } from "react-native";
import { Reveal } from "../../src/hub/motion";
import { layout, spacing } from "../../src/hub/design";
import { formatDate } from "../../src/hub/format-date";
import { modules } from "../../src/hub/registry";
import { useHub } from "../../src/hub/storage";
import { EmptyState, Page, Panel, Section, useNow } from "../../src/hub/ui";
import { dayKey, shiftDay } from "../../src/reminders/model";
import { useWellbeingUsage } from "../../src/wellbeing/usage-context";
import {
  busiestDay,
  summarizeMetric,
  type WeeklyInput,
} from "../../src/insights/metrics";
import {
  MetricTile,
  WeekRhythm,
  type MetricView,
} from "../../src/insights/overview";

export default function Insights() {
  const { width, fontScale } = useWindowDimensions();
  const room = width / fontScale;
  const columns = room >= layout.tablet ? 3 : room >= 340 ? 2 : 1;
  const rows = useHub((s) => s.rows);
  const { days: usage } = useWellbeingUsage();
  const today = dayKey(useNow());
  const input: WeeklyInput = useMemo(
    () => ({ rows, today, usage }),
    [rows, today, usage],
  );
  const views: MetricView[] = useMemo(
    () =>
      modules.flatMap((module) =>
        module.weekly
          ? [
              {
                module,
                metric: module.weekly,
                summary: summarizeMetric(module.weekly, input),
              },
            ]
          : [],
      ),
    [input],
  );
  const busiest = useMemo(
    () =>
      busiestDay(views.map((v) => ({ id: v.module.id, summary: v.summary }))),
    [views],
  );
  const reports = modules.filter((module) => module.insights);
  const [chosen, choose] = useState<string | null>(null);
  const selected =
    reports.find((m) => m.id === chosen) ?? reports[0] ?? null;
  const Report = selected?.insights;
  const tileWidth =
    columns === 1 ? "100%" : columns === 2 ? "47%" : "30%";
  return (
    <Page
      title="Insights"
      eyebrow={
        "Last 7 days · " +
        formatDate(shiftDay(today, -6)).slice(0, 6) +
        " to " +
        formatDate(today).slice(0, 6)
      }
      description="How your week went across your tools, compared with the week before. Measured on this device."
    >
      {views.length || Report ? (
        <>
          {views.length > 0 && (
            <Section title="At a glance">
              <View
                style={{
                  flexDirection: "row",
                  flexWrap: "wrap",
                  gap: spacing.md,
                }}
              >
                {views.map((view) => (
                  <MetricTile
                    key={view.module.id}
                    view={view}
                    input={input}
                    width={tileWidth}
                    selected={view.module.id === selected?.id}
                    onPress={() => choose(view.module.id)}
                  />
                ))}
              </View>
              <WeekRhythm
                views={views}
                input={input}
                busiest={busiest}
                onSelect={choose}
              />
            </Section>
          )}
          {selected && Report ? (
            <Section
              title={(selected.shortName ?? selected.name) + " in detail"}
            >
              <Reveal key={selected.id} style={{ width: "100%" }}>
                <Report />
              </Reveal>
            </Section>
          ) : null}
        </>
      ) : (
        <Panel>
          <EmptyState
            icon="insights"
            title="No reports yet"
            description="Reports appear here as soon as one of your tools has something to measure."
          />
        </Panel>
      )}
    </Page>
  );
}
