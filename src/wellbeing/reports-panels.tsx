import { InsightCard, ReportLink } from "../hub/insight-card";
import { SymbolIcon } from "../hub/symbols";
import React, { Fragment, useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useHub, useTimeFormat } from "../hub/storage";
import { Label, Row, useColors, useNow } from "../hub/ui";
import { Reveal, Touch } from "../hub/motion";
import { Icon } from "../hub/icons";
import { CountText } from "../hub/count-text";
import { layout, spacing, typography } from "../hub/design";
import { Skeleton } from "../hub/loading";
import {
  Btn,
  Panel,
  ActionRow,
  CardHeading,
  Choices,
  ProgressMeter,
} from "./ui";
import { dayKey, localDay, shiftDay } from "../reminders/model";
import { formatDate } from "../hub/format-date";
import { clockTime, formatTime } from "../hub/format-time";
import { useWellbeingUsage } from "./usage-context";
import {
  comparison,
  coverageLabel,
  duration,
  periodDates,
  periodTitles,
  summarize,
  type Period,
} from "./reports";
import type { UsageDay } from "./usage";
import { completedFocusCount } from "./focus-model";
import { appUsageColor, UsageDonut } from "./usage-donut";

function openSection(section: string, extra?: Record<string, string>) {
  router.push({ pathname: "/wellbeing", params: { section, ...extra } });
}

function UsageState() {
  const { status, loading, error, refresh } = useWellbeingUsage();
  const c = useColors();
  if (loading && !error) {
    return (
      <View style={[styles.measurement, { backgroundColor: c.wash }]}>
        <Skeleton heights={[28, 10, 10]} label="Loading usage history" />
        <Label small>Loading usage history</Label>
      </View>
    );
  }
  const needsSettings =
    status?.supported && (!status.granted || !status.enabled);
  const title = error
    ? "Couldn’t refresh usage"
    : !status?.supported
      ? "Device usage unavailable"
      : status.locked
        ? "Device locked"
        : !status.granted
          ? "Usage Access is off"
          : !status.enabled
            ? "Local tracking paused"
            : "No measurements yet";
  const detail =
    error ??
    (!status?.supported
      ? "Screen-time reports are available in the native Android app."
      : status.locked
        ? "Unlock your device to refresh your activity."
        : !status.granted
          ? "Grant Usage Access in Android settings to see your activity."
          : !status.enabled
            ? "Resume local tracking to measure new activity."
            : "Activity will appear here once Android provides a measurement.");
  return (
    <View style={[styles.measurement, { backgroundColor: c.wash }]}>
      <Text style={[typography.button, { color: c.fg }]}>{title}</Text>
      <Label small>{detail}</Label>
      {error && (
        <Row>
          <Btn title="Retry" onPress={refresh} />
        </Row>
      )}
      {!error && needsSettings && (
        <Row>
          <Btn
            title="Tracking settings"
            onPress={() => openSection("settings")}
          />
        </Row>
      )}
    </View>
  );
}

export function CoverageNote({ dates }: { dates: string[] }) {
  const { days, status, error } = useWellbeingUsage();
  const timeFormat = useTimeFormat();
  if (!status) return null;
  const latest = Math.max(
    0,
    ...days
      .filter((d) => dates.includes(d.date))
      .map((d) => d.coverageEnd ?? 0),
  );
  let reason = "";
  if (error) reason = "Refresh failed. Showing saved usage.";
  else if (status.locked) reason = "Android usage data is locked.";
  else if (!status.granted) reason = "Usage Access is off.";
  else if (!status.enabled) reason = "Tracking is paused.";
  if (!latest) return null;
  const end = new Date(latest);
  return (
    <Label small>
      {reason && reason + " "}Recorded through {formatDate(end)} at{" "}
      {formatTime(clockTime(end.getHours(), end.getMinutes()), timeFormat)}.
    </Label>
  );
}

function Total({ ms }: { ms: number }) {
  const c = useColors();
  return (
    <CountText
      value={ms}
      format={duration}
      style={[typography.display, { color: c.fg }]}
    />
  );
}

function Trend({
  days,
  period,
  today,
}: {
  days: UsageDay[];
  period: Period;
  today: string;
}) {
  const match = comparison(days, period, today);
  if (!match)
    return (
      <Label small>Comparison needs matching coverage in both periods.</Label>
    );
  const diff = match.current - match.prior;
  const direction =
    diff === 0
      ? "No change"
      : duration(Math.abs(diff)) + (diff > 0 ? " more" : " less");
  return (
    <Label small>
      {direction} {match.label}
    </Label>
  );
}

function DailyChart({
  days,
  dates,
  packageName,
  selectedDate,
  onSelectDate,
}: {
  days: UsageDay[];
  dates: string[];
  packageName?: string;
  selectedDate?: string;
  onSelectDate?: (date: string) => void;
}) {
  const c = useColors();
  const [localSelection, setLocalSelection] = useState<string | null>(null);
  const selected = selectedDate ?? localSelection;
  const byDate = new Map(days.map((day) => [day.date, day]));
  const bars = dates.map((date) => {
    const day = byDate.get(date);
    const missing = !day || day.coverage === "unavailable";
    const value = missing
      ? null
      : packageName
        ? (day.apps.find((app) => app.packageName === packageName)
            ?.durationMs ?? 0)
        : day.totalMs;
    return { date, value, partial: day?.coverage === "partial" };
  });
  const peak = Math.max(1, ...bars.map((bar) => bar.value ?? 0));
  const describe = (bar: (typeof bars)[number]) =>
    formatDate(bar.date) +
    " · " +
    (bar.value === null
      ? "Unavailable"
      : duration(bar.value) + (bar.partial ? " · partial" : ""));
  const active = bars.find((bar) => bar.date === selected);
  return (
    <View style={styles.chart}>
      {Array.from({ length: Math.ceil(bars.length / 7) }, (_, index) => (
        <View key={index} style={styles.chartWeek}>
          {bars.slice(index * 7, (index + 1) * 7).map((bar) => (
            <Touch
              key={bar.date}
              accessibilityRole="button"
              accessibilityLabel={describe(bar)}
              accessibilityState={{ selected: bar.date === selected }}
              onPress={() => (onSelectDate ?? setLocalSelection)(bar.date)}
              style={[
                styles.chartDay,
                {
                  backgroundColor: bar.date === selected ? c.wash : c.bg,
                },
              ]}
            >
              {bar.value !== null ? (
                <View
                  style={{
                    height: Math.max(2, (bar.value / peak) * 45),
                    width: "52%",
                    borderRadius: 4,
                    backgroundColor:
                      bar.partial && bar.value > 0 ? c.wash : c.accent,
                    borderColor: c.accent,
                    borderWidth: bar.partial && bar.value > 0 ? 1 : 0,
                  }}
                />
              ) : (
                <Text style={{ color: c.muted }}>–</Text>
              )}
              <Text style={{ color: c.muted, fontSize: 12 }}>
                {localDay(bar.date).getDate()}
              </Text>
            </Touch>
          ))}
        </View>
      ))}
      <Text
        accessibilityLiveRegion="polite"
        style={[styles.caption, { color: c.muted }]}
      >
        {active
          ? describe(active)
          : formatDate(dates[0]) +
            " – " +
            formatDate(dates[dates.length - 1]) +
            " · Select a day for details"}
      </Text>
    </View>
  );
}

type OverviewLinks = {
  onOpenUsage?: (params?: Record<string, string>) => void;
  onOpenGoals?: () => void;
};
function Summary({
  onOpenUsage = (params) => openSection("usage", params),
  onOpenGoals = () => openSection("goals"),
  period,
  title,
  chart,
  donut = false,
}: {
  period: Period;
  title: string;
  chart?: boolean;
  donut?: boolean;
} & OverviewLinks) {
  const { days } = useWellbeingUsage();
  const c = useColors();
  const now = useNow();
  const today = dayKey(now);
  const dates = periodDates(period, today);
  const report = summarize(days, dates);
  const rows = useHub((s) => s.rows);
  const start = localDay(dates[0]);
  start.setHours(0, 0, 0, 0);
  const completed = chart
    ? completedFocusCount(rows, start.getTime(), now.getTime() + 1)
    : 0;
  const dailyBudget = rows
    .flatMap((r) =>
      r.kind === "wellbeing.goal" &&
      !r.deleted &&
      r.value.period === "daily" &&
      r.value.startDate <= today &&
      (!r.value.endDate || r.value.endDate >= today)
        ? [r.value]
        : [],
    )
    .sort((a, b) => b.startDate.localeCompare(a.startDate))[0];
  const budgetMs = dailyBudget ? dailyBudget.minutes * 60000 : 0;
  const budgetTitle = !dailyBudget
    ? "Set a daily budget"
    : !report.observed
      ? "Daily budget " + duration(budgetMs) + " · remaining unavailable"
      : duration(Math.max(0, budgetMs - report.totalMs)) +
        " remaining of " +
        duration(budgetMs) +
        (report.complete ? "" : " · partial usage");
  const Container = chart ? InsightCard : Panel;
  return (
    <Container>
      {chart ? (
        <ReportLink
          icon="clock"
          title={title}
          label="View usage"
          onPress={() => onOpenUsage()}
        />
      ) : (
        <CardHeading icon="insights" title={title} />
      )}
      {report.observed ? (
        <>
          {donut ? (
            <UsageDonut
              total={report.totalMs}
              apps={report.apps}
              openUsage={() => onOpenUsage({ period })}
              openApp={(app) => onOpenUsage({ period, app: app.packageName })}
            />
          ) : (
            <Touch
              accessibilityRole="button"
              accessibilityLabel={
                "View screen time, " + duration(report.totalMs)
              }
              onPress={() => onOpenUsage({ period })}
              style={[styles.totalLink, { backgroundColor: c.wash }]}
            >
              <View style={styles.grow}>
                <Total ms={report.totalMs} />
                <Label small>Foreground app time</Label>
              </View>
              <Icon name="next" color={c.accent} size={18} />
            </Touch>
          )}
          <Row>
            <Btn
              title={report.unlocks + " unlocks"}
              onPress={() => onOpenUsage({ period, metric: "unlocks" })}
            />
            <Btn
              title={report.launches + " foreground entries (est.)"}
              onPress={() => onOpenUsage({ period, metric: "entries" })}
            />
          </Row>
          {chart && <DailyChart dates={dates} days={days} />}
          <Trend days={days} period={period} today={today} />
          {report.complete < report.expected && (
            <Label small>{coverageLabel(report)}</Label>
          )}
          <CoverageNote dates={dates} />
          {!donut && report.apps.length > 0 && (
            <View style={styles.list}>
              <Label bold>Most used apps</Label>
              {report.apps.slice(0, 3).map((app) => (
                <ActionRow
                  key={app.packageName}
                  packageName={app.packageName}
                  icon="apps"
                  title={app.label}
                  value={duration(app.durationMs)}
                  label={app.label + " · " + duration(app.durationMs)}
                  onPress={() => onOpenUsage({ period, app: app.packageName })}
                />
              ))}
            </View>
          )}
        </>
      ) : (
        <UsageState />
      )}
      {period === "today" && (
        <View style={styles.list}>
          {budgetMs > 0 && report.observed > 0 && (
            <ProgressMeter
              value={report.totalMs / budgetMs}
              label="Daily budget used"
              warning={report.totalMs >= budgetMs}
            />
          )}
          <Touch
            accessibilityRole="button"
            accessibilityLabel={budgetTitle}
            feedback
            onPress={onOpenGoals}
            style={[
              styles.focusLink,
              { borderColor: c.divider, minHeight: 44 },
            ]}
          >
            <Icon name="time" color={c.accent} size={16} />
            <Text style={[typography.button, { color: c.fg, flex: 1 }]}>
              {budgetTitle}
            </Text>
            <Icon name="next" color={c.muted} size={16} />
          </Touch>
        </View>
      )}
      {chart && (
        <Touch
          accessibilityRole="button"
          accessibilityHint="View goals and progress"
          onPress={onOpenGoals}
          hitSlop={{ bottom: 12 }}
          style={[styles.focusLink, { borderColor: c.divider }]}
        >
          <Text style={[styles.focusCount, { color: c.muted }]}>
            {completed} completed focus{" "}
            {completed === 1 ? "session" : "sessions"} this week
          </Text>
          <SymbolIcon name="timer" size={18} color={c.muted} />
        </Touch>
      )}
      {!chart && !donut && (
        <Btn title="View usage" icon="arrow" onPress={() => onOpenUsage()} />
      )}
    </Container>
  );
}
export function OverviewUsage(links: OverviewLinks) {
  return <Summary period="today" title="Screen time today" donut {...links} />;
}
export function TodayUsage() {
  return <Summary period="today" title="Today's screen time" />;
}
export function WeeklyUsage() {
  return <Summary period="week" title="Weekly screen time" chart />;
}

function ShareBar({ apps }: { apps: UsageDay["apps"] }) {
  const c = useColors();
  return (
    <>
      <View
        aria-hidden
        style={[styles.distribution, { backgroundColor: c.track }]}
      >
        {apps.map((app) => (
          <View
            key={app.packageName}
            style={{
              flex: app.durationMs,
              backgroundColor: appUsageColor(app.packageName),
            }}
          />
        ))}
      </View>
      <Label small>Share of app time. Apps used side by side can overlap.</Label>
    </>
  );
}

function DailyBreakdown({
  day,
  date,
  onSelectApp,
}: {
  day?: UsageDay;
  date: string;
  onSelectApp: (packageName: string) => void;
}) {
  const measured = day && day.coverage !== "unavailable" ? day : undefined;
  const apps = [...(measured?.apps ?? [])]
    .filter((app) => app.durationMs > 0)
    .sort(
      (a, b) => b.durationMs - a.durationMs || a.label.localeCompare(b.label),
    );
  const appTime = apps.reduce((sum, app) => sum + app.durationMs, 0);
  return (
    <View style={styles.list}>
      <CardHeading
        icon="apps"
        title="Screen time by app"
        detail={formatDate(date)}
      />
      {!measured ? (
        <Label small>No usage measurements for this date.</Label>
      ) : (
        <>
          <Total ms={measured.totalMs} />
          <Label small>
            {measured.coverage === "partial"
              ? "Partial foreground app time"
              : "Foreground app time"}
          </Label>
          {apps.length ? (
            <>
              <ShareBar apps={apps} />
              {apps.map((app) => {
                const percent = Math.round((app.durationMs / appTime) * 100);
                return (
                  <ActionRow
                    key={app.packageName}
                    packageName={app.packageName}
                    icon="apps"
                    title={app.label}
                    detail={percent + "% of app time"}
                    value={duration(app.durationMs)}
                    label={
                      app.label +
                      ", " +
                      duration(app.durationMs) +
                      ", " +
                      percent +
                      "% of app time"
                    }
                    onPress={() => onSelectApp(app.packageName)}
                  />
                );
              })}
            </>
          ) : (
            <Label small>No foreground app activity recorded.</Label>
          )}
        </>
      )}
    </View>
  );
}

const periodOptions = (Object.keys(periodTitles) as Period[]).map((value) => ({
  value,
  label: periodTitles[value],
}));
const rankOptions = [
  { value: "duration", label: "Screen time" },
  { value: "launches", label: "Foreground entries" },
] as const;

export function UsagePanel({ wide = false }: { wide?: boolean }) {
  const { days } = useWellbeingUsage();
  const today = dayKey(useNow());
  const [period, setPeriod] = useState<Period>("today");
  const [rank, setRank] = useState<"duration" | "launches">("duration");
  const [selected, select] = useState<string | null>(null);
  const [selectedDay, selectDay] = useState<string | null>(null);
  const params = useLocalSearchParams<{
    period?: string;
    app?: string;
    metric?: string;
  }>();
  useEffect(() => {
    if (params.period && Object.hasOwn(periodTitles, params.period))
      // An incoming deep link resets the local report controls.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPeriod(params.period as Period);
    selectDay(null);
    select(params.app ?? null);
    setRank(params.metric === "entries" ? "launches" : "duration");
  }, [params.app, params.metric, params.period]);
  const dates = periodDates(period, today);
  const report = summarize(days, dates);
  const apps =
    rank === "duration"
      ? report.apps
      : [...report.apps].sort(
          (a, b) => b.launches - a.launches || b.durationMs - a.durationMs,
        );
  const date =
    selectedDay && dates.includes(selectedDay)
      ? selectedDay
      : dates[dates.length - 1];
  const day = days.find((entry) => entry.date === date);
  const detail = apps.find((app) => app.packageName === selected);
  const single = dates.length === 1;
  const appTime = report.apps.reduce((sum, app) => sum + app.durationMs, 0);
  const colors = useColors();
  return (
    <>
      <Panel>
        <CardHeading icon="insights" title="Screen time" />
        <Choices
          label="Reporting period"
          options={periodOptions}
          value={period}
          onChange={(next) => {
            setPeriod(next);
            selectDay(null);
            select(null);
          }}
        />
        {report.observed ? (
          <>
            <Total ms={report.totalMs} />
            <Label>
              {report.unlocks} unlocks · {report.launches} estimated foreground
              entries
            </Label>
            <Label small>{coverageLabel(report)}</Label>
            <CoverageNote dates={dates} />
            <Trend days={days} today={today} period={period} />
          </>
        ) : (
          <UsageState />
        )}
      </Panel>
      {dates.length > 1 && (
        <Panel>
          <CardHeading icon="calendar" title="Screen-time trend" />
          <DailyChart
            days={days}
            dates={dates}
            selectedDate={date}
            onSelectDate={selectDay}
          />
        </Panel>
      )}
      {/* One day's breakdown would repeat the Apps list underneath. */}
      {dates.length > 1 && (
        <Panel>
          <DailyBreakdown day={day} date={date} onSelectApp={select} />
        </Panel>
      )}
      <View style={[styles.ranking, wide && styles.columns]}>
        {report.observed > 0 && (
          <View style={wide && styles.apps}>
            <Panel>
              <CardHeading title="Apps" icon="apps" />
              <Choices
                label="Rank apps by"
                options={rankOptions}
                value={rank}
                onChange={setRank}
              />
              {apps.length ? (
                <View style={styles.list}>
                  {single && <ShareBar apps={report.apps.filter((app) => app.durationMs > 0)} />}
                  {apps.map((app) => {
                    const share =
                      single && rank === "duration" && appTime > 0
                        ? Math.round((app.durationMs / appTime) * 100) + "% of app time"
                        : undefined;
                    const value =
                      rank === "duration"
                        ? duration(app.durationMs)
                        : app.launches + " est. entries";
                    return (
                      <Fragment key={app.packageName}>
                        <ActionRow
                          packageName={app.packageName}
                          icon="apps"
                          title={app.label}
                          detail={share}
                          value={value}
                          label={app.label + " · " + value + (share ? ", " + share : "")}
                          selected={app.packageName === selected}
                          onPress={() =>
                            select(
                              app.packageName === selected
                                ? null
                                : app.packageName,
                            )
                          }
                        />
                        {detail?.packageName === app.packageName && (
                          <Reveal
                            style={[
                              styles.detail,
                              { backgroundColor: colors.bg },
                            ]}
                          >
                            <CardHeading
                              title={detail.label}
                              icon="apps"
                              packageName={detail.packageName}
                            />
                            <Label>
                              {duration(detail.durationMs)} · {detail.launches}{" "}
                              estimated foreground{" "}
                              {detail.launches === 1 ? "entry" : "entries"}
                            </Label>
                            <Label small>
                              {detail.category} · {detail.packageName}
                            </Label>
                            <Label small>
                              {dates.length === 1
                                ? "Seven-day usage trend"
                                : "Usage trend"}
                            </Label>
                            <DailyChart
                              days={days}
                              dates={
                                dates.length === 1
                                  ? Array.from({ length: 7 }, (_, i) =>
                                      shiftDay(dates[0], i - 6),
                                    )
                                  : dates
                              }
                              packageName={detail.packageName}
                            />
                            <Row>
                              <Btn
                                title="Set app limit"
                                icon="bell"
                                onPress={() =>
                                  openSection("limits", {
                                    target: detail.packageName,
                                    targetKind: "app",
                                  })
                                }
                              />
                            </Row>
                          </Reveal>
                        )}
                      </Fragment>
                    );
                  })}
                </View>
              ) : (
                <Label small>No app activity recorded.</Label>
              )}
            </Panel>
          </View>
        )}
        {report.categories.length > 0 && (
          <View style={wide && styles.categories}>
            <Panel>
              <CardHeading title="Categories" icon="list" />
              <Label small>
                Apps used side by side can each accrue foreground time.
              </Label>
              {report.categories.map(([category, ms]) => (
                <ActionRow
                  key={category}
                  title={category}
                  value={duration(ms)}
                  label={"Set limit for " + category + ", " + duration(ms)}
                  onPress={() =>
                    openSection("limits", {
                      target: category,
                      targetKind: "category",
                    })
                  }
                />
              ))}
            </Panel>
          </View>
        )}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  focusLink: {
    flexDirection: "row",
    gap: spacing.sm,
    alignItems: "center",
    borderTopWidth: 1,
    paddingTop: spacing.md,
  },
  focusCount: { ...typography.body, flex: 1, fontSize: 14, lineHeight: 20 },
  measurement: {
    padding: spacing.md,
    borderRadius: layout.controlRadius,
    gap: spacing.xs,
  },
  ranking: { gap: spacing.lg },
  columns: { flexDirection: "row", alignItems: "flex-start" },
  apps: { flex: 3, minWidth: 0 },
  categories: { flex: 2, minWidth: 0 },
  totalLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 14,
    borderRadius: 14,
  },
  grow: { flex: 1, minWidth: 0 },
  list: { gap: 8 },
  distribution: {
    flexDirection: "row",
    height: 8,
    borderRadius: 4,
    overflow: "hidden",
  },
  chart: { gap: 6 },
  chartWeek: { flexDirection: "row", gap: 4 },
  chartDay: {
    flexBasis: "13%",
    flexShrink: 1,
    alignItems: "center",
    justifyContent: "flex-end",
    paddingVertical: 6,
    minHeight: 74,
    borderRadius: 8,
  },
  caption: { fontSize: 13, lineHeight: 19, fontVariant: ["tabular-nums"] },
  detail: { padding: 12, gap: 10, borderRadius: 14 },
});
