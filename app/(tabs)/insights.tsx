import { useMemo, useRef, useState, type ComponentRef } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { layout } from "../../src/hub/design";
import { formatDate } from "../../src/hub/format-date";
import { modules } from "../../src/hub/registry";
import { useHub } from "../../src/hub/storage";
import { EmptyState, Page, Panel, Section, useColors, useNow } from "../../src/hub/ui";
import { dayKey, shiftDay } from "../../src/reminders/model";
import { useWellbeingUsage } from "../../src/wellbeing/usage-context";
import {
  biggestShift,
  busiestDay,
  dayFullness,
  summarizeMetric,
  type WeeklyInput,
} from "../../src/insights/metrics";
import {
  MetricRow,
  ShiftCard,
  WeekRhythm,
  type MetricView,
  type TileHandle,
} from "../../src/insights/overview";
import { WeekPanel, usePanelInk } from "../../src/insights/week-panel";
import { ExpandedInsight } from "../../src/insights/expanded-card";
import { useCloseOnLeave } from "../../src/hub/close-on-leave";

type Expanded = {
  id: string;
  /** What was pressed: the tile, or a day in the rhythm grid. */
  target: unknown;
  fromTile: boolean;
  /** The card covers its tile, so the tile is hidden underneath. */
  covered: boolean;
};

export default function Insights() {
  const c = useColors();
  const panel = usePanelInk();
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
  const { days, busiest, shift } = useMemo(() => {
    const summaries = views.map((v) => ({ id: v.module.id, summary: v.summary }));
    return {
      days: dayFullness(summaries),
      busiest: busiestDay(summaries),
      shift: biggestShift(views),
    };
  }, [views]);
  const tiles = useRef(new Map<string, TileHandle>());
  // Where each card rests. A finger still on a card shrinks the card itself,
  // so the popup measures the frame around it instead.
  const frames = useRef(new Map<string, ComponentRef<typeof View>>());
  const [expanded, setExpanded] = useState<Expanded | null>(null);
  const active = expanded
    ? views.find((v) => v.module.id === expanded.id)
    : undefined;

  // The popup grows out of whatever was pressed, and measures it itself
  // in its own frame of reference.
  function open(id: string, target: unknown, fromTile: boolean) {
    if (expanded) return;
    setExpanded({ id, target, fromTile, covered: false });
  }
  // A link inside the report opens another screen while this one stays
  // mounted underneath: the card goes at once instead of covering it.
  useCloseOnLeave(() => setExpanded(null));
  function closed() {
    const id = expanded?.id;
    setExpanded(null);
    // Keyboard users land back on the card they opened.
    if (id && Platform.OS === "web") tiles.current.get(id)?.focus?.();
  }

  return (
    <Page
      title="Insights"
      banner={
        views.length
          ? {
              color: panel.ground,
              content: (
                <WeekPanel
                  views={views}
                  input={input}
                  days={days}
                  busiest={busiest}
                  range={
                    formatDate(shiftDay(today, -6)).slice(0, 6) +
                    " to " +
                    formatDate(today).slice(0, 6)
                  }
                />
              ),
            }
          : undefined
      }
    >
      {views.length ? (
        <>
          {shift && (
            <Section title="Biggest change">
              <ShiftCard
                view={shift}
                input={input}
                onPress={(target) => open(shift.module.id, target, false)}
              />
            </Section>
          )}
          <Section title="Every tool this week">
            <View style={[styles.ledger, { backgroundColor: c.surface }]}>
              {views.map((view, index) => (
                <View key={view.module.id}>
                  {index > 0 && (
                    <View style={[styles.line, { backgroundColor: c.divider }]} />
                  )}
                  <MetricRow
                    ref={(node) => {
                      if (node) tiles.current.set(view.module.id, node);
                      else tiles.current.delete(view.module.id);
                    }}
                    frame={(node) => {
                      if (node) frames.current.set(view.module.id, node);
                      else frames.current.delete(view.module.id);
                    }}
                    view={view}
                    input={input}
                    expanded={expanded?.id === view.module.id}
                    hidden={
                      expanded?.id === view.module.id &&
                      expanded.fromTile &&
                      expanded.covered
                    }
                    onPress={() =>
                      open(
                        view.module.id,
                        frames.current.get(view.module.id),
                        true,
                      )
                    }
                  />
                </View>
              ))}
            </View>
          </Section>
          <WeekRhythm
            views={views}
            input={input}
            onSelect={(id, target) => open(id, target, false)}
          />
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
      {expanded && active ? (
        <ExpandedInsight
          key={expanded.id}
          view={active}
          input={input}
          report={active.module.insights}
          source={() =>
            expanded.fromTile
              ? frames.current.get(expanded.id)
              : expanded.target
          }
          fromTile={expanded.fromTile}
          onReady={() =>
            setExpanded((now) => (now ? { ...now, covered: true } : now))
          }
          onClosed={closed}
        />
      ) : null}
    </Page>
  );
}

const styles = StyleSheet.create({
  ledger: { borderRadius: layout.radius, borderCurve: "continuous", overflow: "hidden" },
  line: { height: 1, marginStart: 56 },
});
