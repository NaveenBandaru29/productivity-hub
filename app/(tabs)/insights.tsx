import { useMemo, useRef, useState, type ComponentRef } from "react";
import { Platform, View, useWindowDimensions } from "react-native";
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
  type TileHandle,
} from "../../src/insights/overview";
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
      description="Compared with the week before. Tap a tool for its report."
    >
      {views.length ? (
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
                width={tileWidth}
                expanded={expanded?.id === view.module.id}
                hidden={
                  expanded?.id === view.module.id &&
                  expanded.fromTile &&
                  expanded.covered
                }
                onPress={() =>
                  void open(
                    view.module.id,
                    frames.current.get(view.module.id),
                    true,
                  )
                }
              />
            ))}
          </View>
          <WeekRhythm
            views={views}
            input={input}
            busiest={busiest}
            onSelect={(id, target) => void open(id, target, false)}
          />
        </Section>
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
