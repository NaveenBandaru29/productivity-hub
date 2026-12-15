import { useEffect, useMemo, useState } from "react";
import { router } from "expo-router";
import { StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { layout, spacing, typography } from "../hub/design";
import { formatDate } from "../hub/format-date";
import { clockTime, formatTime } from "../hub/format-time";
import { Icon } from "../hub/icons";
import { Reveal, Touch } from "../hub/motion";
import { usePopup } from "../hub/popup";
import { useHub, useTimeFormat } from "../hub/storage";
import { Btn, Label, Page, Row, run, useColors, useNow } from "../hub/ui";
import { dayKey } from "../reminders/model";
import { WaterSelector, WaterAction, WaterCard } from "./water-ui";
import { SymbolIcon } from "../hub/symbols";
import { Timeline, DrinkHistory } from "./history";
import {
  logWater,
  removeWaterRecord,
  saveGoal,
  updateWaterPreferences,
} from "./actions";
import { AmountForm, ReminderControls } from "./controls";
import {
  hydrationHistory,
  nextWaterReminder,
  preferences,
  volume,
} from "./hydration";
import { summarizeWater } from "./model";
import { WaterReport } from "./report";
import { Reservoir } from "./reservoir";
export { WaterWidget, WaterInsights } from "./hub-components";

const tabs = [
  { value: "today", label: "Today" },
  { value: "history", label: "History" },
  { value: "analytics", label: "Analytics" },
] as const;
type Tab = (typeof tabs)[number]["value"];

export function WaterScreen() {
  const now = useNow(),
    today = dayKey(now),
    rows = useHub((s) => s.rows),
    c = useColors();
  const { confirm } = usePopup();
  const { width, fontScale } = useWindowDimensions();
  const columns = width / fontScale >= 800;
  const data = useMemo(() => summarizeWater(rows, today), [rows, today]);
  const history = useMemo(() => hydrationHistory(rows, today), [rows, today]);
  const prefs = preferences(rows),
    unit = prefs.unit,
    format = useTimeFormat();
  const next = nextWaterReminder(prefs, now);
  const [tab, setTab] = useState<Tab>("today");
  const [settings, setSettings] = useState(false);
  const [form, setForm] = useState<"goal" | "drink" | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [limit, setLimit] = useState(14);
  const [notice, setNotice] = useState<{ ml: number } | null>(null);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 2800);
    return () => clearTimeout(timer);
  }, [notice]);
  async function add(ml: number) {
    await logWater(ml);
    setNotice({ ml });
  }
  function back() {
    if (settings) {
      setSettings(false);
      setForm(null);
    } else if (router.canGoBack()) router.back();
    else router.replace("/apps");
  }
  const goalEditor =
    form === "goal" ? (
      <>
        <AmountForm
          label="Daily goal"
          unit={unit}
          initial={data.goal === null ? "" : volume(data.goal, unit)}
          submitLabel="Save goal"
          onSave={saveGoal}
          onClose={() => setForm(null)}
        />
        {data.goal !== null && (
          <Row>
            <Btn
              title="Clear goal"
              quiet
              onPress={() =>
                void confirm({
                  tone: "danger",
                  icon: "delete",
                  title: "Clear your daily goal?",
                  description:
                    "The goal will be removed. Your logged drinks stay on this device.",
                  details: [
                    {
                      label: "Current goal",
                      value:
                        data.goal === null
                          ? "None"
                          : volume(data.goal, unit) + " " + unit,
                    },
                  ],
                  confirmLabel: "Clear goal",
                  cancelLabel: "Keep goal",
                  onConfirm: async () => {
                    await removeWaterRecord("water.goal", "daily");
                    setForm(null);
                  },
                })
              }
            />
          </Row>
        )}
      </>
    ) : null;
  function openSettings() {
    setForm(null);
    setSettings(true);
  }
  const { accent: ink } = c;
  return (
    <Page
      compact
      narrow={settings}
      title={settings ? "Hydration settings" : "Water"}
      eyebrow={settings ? "Hydration · Preferences" : "Hydration · " + tab}
      onBack={back}
      headerAction={
        !settings && (
          <Touch
            accessibilityRole="button"
            tooltip
            accessibilityLabel="Hydration settings"
            hitSlop={4}
            feedback
            onPress={openSettings}
            style={[
              styles.header,
              { backgroundColor: c.surface, borderColor: c.border },
            ]}
          >
            <Icon name="settings" size={17} color={c.fg} />
          </Touch>
        )
      }
    >
      {settings ? (
        <Reveal style={styles.stack}>
          <WaterCard title="Daily goal">
            {data.goal !== null && (
              <Text style={[typography.numeric, { color: c.fg }]}>
                {volume(data.goal, unit)} {unit}
              </Text>
            )}
            {goalEditor ?? (
              <WaterAction
                icon="edit"
                title={
                  data.goal === null ? "Set daily goal" : "Edit daily goal"
                }
                onPress={() => setForm("goal")}
              />
            )}
          </WaterCard>
          <WaterCard title="Display units">
            <WaterSelector
              variant="units"
              label="Display units"
              value={unit}
              options={[
                { value: "mL", label: "Millilitres" },
                { value: "L", label: "Litres" },
              ]}
              onChange={(v) =>
                run(() => updateWaterPreferences((p) => ({ ...p, unit: v })))
              }
            />
          </WaterCard>
          <ReminderControls prefs={prefs} />
        </Reveal>
      ) : (
        <>
          <WaterSelector
            label="Hydration views"
            options={tabs}
            value={tab}
            onChange={(v) => {
              setTab(v);
              setForm(null);
            }}
          />
          <Reveal key={tab} style={styles.stack} exit={false}>
            {tab === "today" && (
              <>
                <View style={[styles.stack, columns && styles.columns]}>
                  <View style={[styles.column, columns && styles.col]}>
                    <Reservoir
                      ml={data.todayMl}
                      goal={data.goal}
                      unit={unit}
                      date={formatDate(today)}
                      onEdit={() => setForm("goal")}
                    />
                    {goalEditor && (
                      <WaterCard title="Daily goal">{goalEditor}</WaterCard>
                    )}
                  </View>
                  <View style={[styles.column, columns && styles.col]}>
                    <WaterCard
                      title="Log a drink"
                      action={
                        notice && (
                          <Reveal>
                            <Text
                              accessibilityLiveRegion="polite"
                              style={[typography.label, { color: c.success }]}
                            >
                              {volume(notice.ml, unit)} {unit} added!
                            </Text>
                          </Reveal>
                        )
                      }
                    >
                      <View style={styles.presets}>
                        {[150, 250, 350, 500].map((ml) => (
                          <Touch
                            key={ml}
                            feedback
                            accessibilityRole="button"
                            accessibilityLabel={
                              "Log " + volume(ml, unit) + " " + unit
                            }
                            onPress={() => run(() => add(ml))}
                            style={[
                              styles.serving,
                              {
                                backgroundColor:
                                  notice?.ml === ml ? c.track : c.wash,
                              },
                            ]}
                          >
                            <Text
                              style={[
                                typography.numeric,
                                { color: c.fg, flexShrink: 1 },
                              ]}
                            >
                              {volume(ml, unit)} {unit}
                            </Text>
                            <SymbolIcon
                              name={notice?.ml === ml ? "check" : "add"}
                              size={18}
                              color={notice?.ml === ml ? c.success : c.accent}
                            />
                          </Touch>
                        ))}
                      </View>
                      {form === "drink" ? (
                        <AmountForm
                          sheet
                          label="Drink amount"
                          unit={unit}
                          submitLabel="Log drink"
                          onSave={add}
                          onClose={() => setForm(null)}
                        />
                      ) : (
                        <Touch
                          accessibilityRole="button"
                          feedback
                          accessibilityLabel="Custom amount"
                          onPress={() => setForm("drink")}
                          style={[styles.custom, { backgroundColor: c.wash }]}
                        >
                          <SymbolIcon name="add" size={16} color={c.fg} />
                          <Text style={[typography.label, { color: c.fg }]}>
                            Custom amount
                          </Text>
                        </Touch>
                      )}
                    </WaterCard>
                  </View>
                </View>
                <View style={[styles.stack, columns && styles.columns]}>
                  <View style={[styles.column, columns && styles.col]}>
                    <WaterCard title="Today's drinks">
                      <Timeline drinks={data.drinks} unit={unit} />
                    </WaterCard>
                  </View>
                  <View style={[styles.column, columns && styles.col]}>
                    <WaterCard title="Hydration rhythm">
                      <Row>
                        <Icon name="repeat" color={ink} />
                        <Label bold>
                          {history.streak}{" "}
                          {history.streak === 1 ? "day" : "days"} in a row
                        </Label>
                      </Row>
                      {history.dates.length > 0 && (
                        <Row>
                          <Icon name="star" color={ink} />
                          <Label>
                            {history.streak >= 7
                              ? "7-day logging streak"
                              : "First drink logged"}
                          </Label>
                        </Row>
                      )}
                      <Row>
                        <Icon name="bell" color={ink} />
                        <Label>
                          {next
                            ? "Next scheduled · " +
                              (next.day === today ? "Today" : "Tomorrow") +
                              " " +
                              formatTime(
                                clockTime(
                                  next.at.getHours(),
                                  next.at.getMinutes(),
                                ),
                                format,
                              )
                            : "No upcoming water reminders"}
                        </Label>
                      </Row>
                      <Btn
                        title="Manage reminders"
                        quiet
                        onPress={openSettings}
                      />
                    </WaterCard>
                  </View>
                </View>
                <WaterReport
                  goal={data.goal}
                  today={today}
                  days={history.days}
                  unit={unit}
                />
              </>
            )}
            {tab === "analytics" && (
              <WaterReport
                monthly
                goal={data.goal}
                today={today}
                days={history.days}
                unit={unit}
              />
            )}
            {tab === "history" && (
              <DrinkHistory
                expanded={expanded}
                setExpanded={setExpanded}
                limit={limit}
                setLimit={setLimit}
                history={history}
                today={today}
                unit={unit}
              />
            )}
          </Reveal>
        </>
      )}
    </Page>
  );
}
const styles = StyleSheet.create({
  stack: { gap: spacing.lg },
  columns: { flexDirection: "row", alignItems: "flex-start" },
  column: { minWidth: 0, gap: spacing.lg },
  col: { flex: 1 },
  presets: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  serving: {
    flexGrow: 1,
    flexBasis: "45%",
    minHeight: layout.touchTarget,
    borderRadius: layout.controlRadius,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
    paddingHorizontal: 14,
  },
  header: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  custom: {
    minHeight: layout.touchTarget,
    borderRadius: 24,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.xs,
  },
});
