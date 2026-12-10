import { useEffect, useMemo, useState } from "react";
import { router } from "expo-router";
import { StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { spacing, typography } from "../hub/design";
import { formatDate } from "../hub/format-date";
import { clockTime, formatTime } from "../hub/format-time";
import { Icon } from "../hub/icons";
import { Reveal, Touch } from "../hub/motion";
import { usePopup } from "../hub/popup";
import { useHub, useTimeFormat } from "../hub/storage";
import {
  Btn,
  Label,
  Page,
  Panel,
  Row,
  run,
  useColors,
  useNow,
} from "../hub/ui";
import { dayKey } from "../reminders/model";
import { Choices } from "../wellbeing/ui";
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
  type Drink,
  type Unit,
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

function Timeline({ drinks, unit }: { drinks: Drink[]; unit: Unit }) {
  const c = useColors();
  const format = useTimeFormat();
  const { confirm } = usePopup();
  if (!drinks.length)
    return <Label small>Your first drink today will appear here.</Label>;
  return (
    <View>
      {drinks.map(({ id, value }, i) => {
        const time = formatTime(value.time, format);
        return (
          <View
            key={id}
            style={[
              styles.entry,
              {
                borderTopColor: c.border,
                borderTopWidth: i ? StyleSheet.hairlineWidth : 0,
              },
            ]}
          >
            <View
              style={[
                styles.marker,
                { backgroundColor: c.wash },
              ]}
            >
              <Icon
                name="water"
                size={16}
                color={c.accent}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Label bold>
                {volume(value.ml, unit)} {unit}
              </Label>
              <Label small>{time}</Label>
            </View>
            <Btn
              title={
                "Remove " +
                volume(value.ml, unit) +
                " " +
                unit +
                " at " +
                time
              }
              icon="delete"
              iconOnly
              quiet
              onPress={() =>
                void confirm({
                  tone: "danger",
                  icon: "delete",
                  title: "Remove this drink?",
                  description:
                    "It will be removed from today’s total. You can log it again at any time.",
                  details: [
                    {
                      label: "Amount",
                      value: volume(value.ml, unit) + " " + unit,
                    },
                    { label: "Time", value: time },
                  ],
                  confirmLabel: "Remove drink",
                  cancelLabel: "Keep drink",
                  onConfirm: () => removeWaterRecord("water.drink", id),
                })
              }
            />
          </View>
        );
      })}
    </View>
  );
}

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
  const [notice, setNotice] = useState<{ ml: number } | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [limit, setLimit] = useState(14);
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
    ) : (
      <Row>
        <Btn
          title={data.goal === null ? "Set daily goal" : "Edit daily goal"}
          icon="settings"
          onPress={() => setForm("goal")}
        />
      </Row>
    );
  const { accent: ink } = c;
  return (
    <Page
      title={settings ? "Hydration settings" : "Water"}
      eyebrow={settings ? "Hydration · Preferences" : "Hydration · Today"}
      onBack={back}
      headerAction={
        !settings && (
          <Btn
            title="Hydration settings"
            icon="settings"
            iconOnly
            onPress={() => {
              setForm(null);
              setSettings(true);
            }}
          />
        )
      }
    >
      {settings ? (
        <Reveal style={styles.stack}>
          <Panel title="Daily goal">
            {data.goal !== null && (
              <Label>
                {volume(data.goal, unit)} {unit}
              </Label>
            )}
            {goalEditor}
          </Panel>
          <Panel title="Display units">
            <Choices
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
          </Panel>
          <ReminderControls prefs={prefs} />
        </Reveal>
      ) : (
        <>
          <Choices
            sliding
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
                    />
                    {goalEditor}
                  </View>
                  <View style={[styles.column, columns && styles.col]}>
                    <Panel title="Log a drink">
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
                            style={[styles.serving, { backgroundColor: c.surface, borderColor: c.border }]}
                          >
                            <Text style={[styles.amount, { color: c.fg }]}>
                              {volume(ml, unit)} {unit}
                            </Text>
                            <View
                              style={[
                                styles.plus,
                                { backgroundColor: c.wash },
                              ]}
                            >
                              <Icon name="plus" size={14} color={c.accent} />
                            </View>
                          </Touch>
                        ))}
                      </View>
                      {form === "drink" ? (
                        <AmountForm
                          label="Drink amount"
                          unit={unit}
                          submitLabel="Log drink"
                          onSave={add}
                          onClose={() => setForm(null)}
                        />
                      ) : (
                        <Row>
                          <Btn
                            title="Custom amount"
                            icon="plus"
                            quiet
                            onPress={() => setForm("drink")}
                          />
                        </Row>
                      )}
                      {notice && (
                        <Reveal>
                          <Text
                            accessibilityLiveRegion="polite"
                            style={[typography.label, { color: c.success }]}
                          >
                            {volume(notice.ml, unit)} {unit} added!
                          </Text>
                        </Reveal>
                      )}
                    </Panel>
                  </View>
                </View>
                <View style={[styles.stack, columns && styles.columns]}>
                  <View style={[styles.column, columns && styles.col]}>
                    <Panel title="Today's drinks">
                      <Timeline drinks={data.drinks} unit={unit} />
                    </Panel>
                  </View>
                  <View style={[styles.column, columns && styles.col]}>
                    <Panel title="Hydration rhythm">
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
                        onPress={() => {
                          setSettings(true);
                          setForm(null);
                        }}
                      />
                    </Panel>
                  </View>
                </View>
                <WaterReport today={today} days={history.days} unit={unit} />
              </>
            )}
            {tab === "analytics" && (
              <WaterReport
                monthly
                today={today}
                days={history.days}
                unit={unit}
              />
            )}
            {tab === "history" && (
              <Panel title="Drink history">
                {!history.dates.length && (
                  <Label small>
                    Log your first drink to see your daily history here.
                  </Label>
                )}
                {history.dates.slice(0, limit).map((day) => {
                  const record = history.days.get(day)!;
                  return (
                    <View key={day}>
                      <Touch
                        accessibilityRole="button"
                        accessibilityState={{ expanded: expanded === day }}
                        feedback
                        onPress={() =>
                          setExpanded(expanded === day ? null : day)
                        }
                        style={[
                          styles.historyRow,
                          { borderBottomColor: c.border },
                        ]}
                      >
                        <View
                          style={[styles.rowIcon, { backgroundColor: c.wash }]}
                        >
                          <Icon name="calendar" color={ink} size={18} />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Label bold>
                            {day === today ? "Today" : formatDate(day)}
                          </Label>
                          <Label small>
                            {record.drinks.length}{" "}
                            {record.drinks.length === 1 ? "drink" : "drinks"}
                          </Label>
                        </View>
                        <Label bold>
                          {volume(record.ml, unit)} {unit}
                        </Label>
                        <Icon
                          name={expanded === day ? "up" : "down"}
                          size={16}
                          color={c.muted}
                        />
                      </Touch>
                      {expanded === day && (
                        <Reveal>
                          <Timeline drinks={record.drinks} unit={unit} />
                        </Reveal>
                      )}
                    </View>
                  );
                })}
                {history.dates.length > limit && (
                  <Btn
                    title="Show earlier days"
                    quiet
                    onPress={() => setLimit(limit + 14)}
                  />
                )}
              </Panel>
            )}
          </Reveal>
        </>
      )}
    </Page>
  );
}
const styles = StyleSheet.create({
  stack: { gap: spacing.xl },
  columns: { flexDirection: "row", alignItems: "flex-start" },
  column: { minWidth: 0, gap: 8 },
  col: { flex: 1 },
  presets: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  serving: {
    flexGrow: 1,
    flexBasis: "45%",
    minHeight: 58,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
    paddingHorizontal: 14,
  },
  plus: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  amount: typography.subheading,
  entry: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 10,
    paddingVertical: 9,
  },
  marker: {
    height: 34,
    width: 34,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  historyRow: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: 9,
  },
});
