import { ActionSheet, SheetField } from "../hub/action-sheet";
import React, { useEffect, useState } from "react";
import { randomUUID } from "expo-crypto";
import { useLocalSearchParams } from "expo-router";
import { Label, Row, useNow } from "../hub/ui";
import { useHub, write, mutateRows } from "../hub/storage";
import { SettingsToggle } from "../hub/settings-ui";
import type { Row as StoredRow } from "../hub/backup";
import { dayKey } from "../reminders/model";
import {
  boundLimits,
  boundLimitGroups,
  limitProgress,
  elapsedLimitDates,
  type Limit,
  type LimitBinding,
  type LimitPeriod,
  type LimitGroup,
} from "./limits";
import { enableWarnings, usePreferences } from "./preferences";
import { openWellbeingNotificationSettings } from "./notification-access";
import { refreshUsage, useWellbeingUsage } from "./usage-context";
import { duration } from "./reports";
import { CoverageNote } from "./reports-panels";
import {
  Btn,
  Panel,
  ActionRow,
  CardHeading,
  Choices,
  ProgressMeter,
} from "./ui";
import { usePopup } from "../hub/popup";
import { RestrictionAccess } from "./restriction-access";

const categories = [
  "Accessibility",
  "Audio",
  "Game",
  "Image",
  "Maps",
  "News",
  "Productivity",
  "Social",
  "Video",
  "Uncategorized",
];
type Target = { target: string; label: string };
type Entry = ReturnType<typeof boundLimits>[number];
type Draft = {
  id: string;
  period: LimitPeriod;
  kind: Limit["targetKind"];
  target: Target | null;
  minutes: string;
  enabled: boolean;
  warn: boolean;
  block: boolean;
  graceMinutes: string;
  dayOverrides: { dayOfWeek: number; minutes: string }[];
};

const DAYS_OF_WEEK = [
  { name: "Sun", index: 0 },
  { name: "Mon", index: 1 },
  { name: "Tue", index: 2 },
  { name: "Wed", index: 3 },
  { name: "Thu", index: 4 },
  { name: "Fri", index: 5 },
  { name: "Sat", index: 6 },
];

function defaultDayOverrides(): { dayOfWeek: number; minutes: string }[] {
  return DAYS_OF_WEEK.map((d) => ({ dayOfWeek: d.index, minutes: "" }));
}

function draftFor(entry?: Entry, period: LimitPeriod = "daily"): Draft {
  return {
    id: entry?.rule.id ?? randomUUID(),
    period: entry?.rule.period ?? period,
    kind: entry?.rule.targetKind ?? "app",
    target: entry?.binding ?? null,
    minutes: String(entry?.rule.minutes ?? 30),
    enabled: entry?.rule.enabled ?? true,
    warn: entry?.rule.warnAt80 ?? false,
    block: entry?.binding?.blockWhenReached === true,
    graceMinutes: String(entry?.rule.graceMinutes ?? 0),
    dayOverrides: defaultDayOverrides().map((day) => {
      const saved = entry?.rule.dayOverrides.find(
        (value) => value.dayOfWeek === day.dayOfWeek,
      );
      return saved ? { ...day, minutes: String(saved.minutes) } : day;
    }),
  };
}

function bindingRow(binding: LimitBinding, deleted = false): StoredRow {
  return {
    kind: "wellbeing.binding",
    id: binding.ruleId,
    value: binding,
    updated: 0,
    deleted,
  };
}
function ruleRow(rule: Limit, deleted = false): StoredRow {
  return {
    kind: "wellbeing.limit",
    id: rule.id,
    value: rule,
    updated: 0,
    deleted,
  };
}

function groupRow(group: LimitGroup, deleted = false): StoredRow {
  return {
    kind: "wellbeing.limitGroup",
    id: group.id,
    value: group,
    updated: 0,
    deleted,
  };
}

const limitSections = [
  { value: "limits", label: "Limits", icon: "time" },
  { value: "groups", label: "Groups", icon: "list" },
] as const;
const limitPeriods = (["daily", "weekly", "monthly"] as const).map((value) => ({
  value,
  label: periodLabel(value),
}));

function periodLabel(period: LimitPeriod): string {
  switch (period) {
    case "daily":
      return "Daily";
    case "weekly":
      return "Weekly";
    case "monthly":
      return "Monthly";
  }
}

export function LimitsPanel() {
  const rows = useHub((s) => s.rows);
  const { days, status } = useWellbeingUsage();
  const preferences = usePreferences();
  const today = dayKey(useNow());
  const [activePeriod, setActivePeriod] = useState<LimitPeriod>("daily");
  const [activeTab, setActiveTab] = useState<"limits" | "groups">("limits");
  const entries = boundLimits(rows);
  const groups = boundLimitGroups(rows);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [groupDraft, setGroupDraft] = useState<{
    id: string;
    name: string;
    limitIds: string[];
    enabled: boolean;
  } | null>(null);
  const { confirm } = usePopup();
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [alertsDenied, setAlertsDenied] = useState(false);
  const params = useLocalSearchParams<{
    target?: string;
    targetKind?: string;
    ruleId?: string;
  }>();
  const apps = new Map<string, Target>();
  for (const d of days)
    for (const app of d.apps)
      apps.set(app.packageName, { target: app.packageName, label: app.label });
  useEffect(() => {
    if (
      !params.target ||
      (params.targetKind !== "app" && params.targetKind !== "category")
    )
      return;
    const target = params.target;
    const existing = boundLimits(useHub.getState().rows).find(
      (e) =>
        e.rule.targetKind === params.targetKind && e.binding?.target === target,
    );
    const app = days
      .flatMap((d) => d.apps)
      .find((a) => a.packageName === target);
    // Apply a new router target once while preserving edits on subsequent usage refreshes.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setActivePeriod(existing?.rule.period ?? "daily");
    setActiveTab("limits");
    setDraft({
      ...draftFor(existing),
      kind: params.targetKind,
      target: { target, label: app?.label ?? target },
    });
    // Only initialize from navigation. A background refresh must preserve field edits.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.target, params.targetKind]);
  function edit(entry?: Entry) {
    setQuery("");
    setDraft(draftFor(entry, activePeriod));
  }
  function change(updates: Partial<Draft>) {
    setDraft((d) => d && { ...d, ...updates });
  }
  function editGroup(group?: LimitGroup) {
    setQuery("");
    setGroupDraft({
      id: group?.id ?? randomUUID(),
      name: group?.name ?? "",
      limitIds: group?.limitIds ?? [],
      enabled: group?.enabled ?? true,
    });
  }
  async function save() {
    if (!draft || busy) return;
    const minutes = Number(draft.minutes);
    if (!/^\d+$/.test(draft.minutes) || minutes < 1 || minutes > 1440)
      throw new Error(
        `Enter a ${periodLabel(draft.period)} limit from 1 to 1440 minutes.`,
      );
    const graceMinutes = Number(draft.graceMinutes);
    if (
      !/^\d+$/.test(draft.graceMinutes) ||
      graceMinutes < 0 ||
      graceMinutes > 1440
    )
      throw new Error("Enter grace minutes from 0 to 1440.");
    const overrides = draft.dayOverrides.filter(
      (day) => day.minutes.trim() !== "",
    );
    if (
      overrides.some(
        (day) =>
          !/^\d+$/.test(day.minutes) ||
          Number(day.minutes) < 1 ||
          Number(day.minutes) > 1440,
      )
    )
      throw new Error(
        "Enter a weekday allowance from 1 to 1440 minutes or leave it blank.",
      );
    setBusy(true);
    try {
      const rule: Limit = {
        id: draft.id,
        targetKind: draft.kind,
        minutes,
        enabled: draft.enabled,
        warnAt80: draft.warn,
        period: draft.period,
        graceMinutes,
        dayOverrides: overrides.map((day) => ({
          dayOfWeek: day.dayOfWeek,
          minutes: Number(day.minutes),
        })),
      };
      await mutateRows((rows) => {
        const latest = boundLimits(rows);
        if (
          draft.target &&
          latest.some(
            (e) =>
              e.rule.id !== draft.id &&
              e.rule.targetKind === draft.kind &&
              e.binding?.target === draft.target?.target &&
              e.rule.period === draft.period,
          )
        )
          throw new Error("A limit already exists for this target and period.");
        const current = latest.find((e) => e.rule.id === rule.id);
        // Clearing a target leaves a local tombstone with the last spent extension.
        const storedBinding = rows.find(
          (row) => row.kind === "wellbeing.binding" && row.id === rule.id,
        );
        const changes = [ruleRow(rule)];
        if (draft.target)
          changes.push(
            bindingRow({
              ruleId: rule.id,
              target: draft.target.target,
              label: draft.target.label,
              ...(draft.period === "daily" &&
                draft.block && { blockWhenReached: true }),
              extendedDate:
                storedBinding?.kind === "wellbeing.binding"
                  ? storedBinding.value.extendedDate
                  : null,
            }),
          );
        else if (current?.binding)
          changes.push(bindingRow(current.binding, true));
        return changes;
      });
      setActivePeriod(rule.period);
      setActiveTab("limits");
      setDraft(null);
    } finally {
      setBusy(false);
    }
  }
  async function saveGroup() {
    if (!groupDraft || busy) return;
    const name = groupDraft.name.trim();
    if (!name || name.length > 50)
      throw new Error("Enter a group name of 1 to 50 characters.");
    setBusy(true);
    try {
      await write([groupRow({ ...groupDraft, name })]);
      setGroupDraft(null);
    } finally {
      setBusy(false);
    }
  }
  const choices =
    draft?.kind === "category"
      ? categories.map((target) => ({ target, label: target }))
      : [...apps.values()].sort((a, b) => a.label.localeCompare(b.label));
  const matching = choices.filter((choice) =>
    (choice.label + " " + choice.target)
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  const sortedEntries = [...entries].sort(
    (a, b) =>
      Number(b.rule.id === params.ruleId) - Number(a.rule.id === params.ruleId),
  );
  // Filter entries by active period
  const periodEntries = sortedEntries.filter(
    (e) => e.rule.period === activePeriod,
  );

  return (
    <>
      <Panel>
        <CardHeading
          icon="bell"
          title="Time allowances"
          detail={
            status?.restrictionSupported
              ? "Choose an advisory or blocking action for each daily limit."
              : "Daily limits can send advisory alerts on supported Android builds."
          }
        />
        {activeTab === "limits" && (
          <CoverageNote dates={elapsedLimitDates(activePeriod, today)} />
        )}
        {status?.supported &&
          (!preferences.warnings || !status.notificationsGranted) && (
            <>
              <Label small>
                Enable notifications to know when a daily limit is reached. You
                can also choose an early warning per limit.
              </Label>
              {!preferences.warnings && (
                <Btn
                  title="Enable limit notifications"
                  onPress={async () => {
                    setAlertsDenied(!(await enableWarnings()));
                    await refreshUsage();
                  }}
                />
              )}
              {(alertsDenied ||
                (preferences.warnings && !status.notificationsGranted)) && (
                <Btn
                  title="Open notification settings"
                  icon="settings"
                  onPress={openWellbeingNotificationSettings}
                />
              )}
            </>
          )}
        <Choices
          label="Limit settings"
          sliding
          options={limitSections}
          value={activeTab}
          onChange={setActiveTab}
        />
        {activeTab === "limits" && (
          <>
            <Choices
              label="Limit period"
              options={limitPeriods}
              value={activePeriod}
              onChange={setActivePeriod}
            />
            {!periodEntries.length && (
              <Label small>No {activePeriod} limits yet.</Label>
            )}
            <Row>
              <Btn
                primary
                icon="plus"
                title={"Add " + periodLabel(activePeriod) + " limit"}
                onPress={() => edit()}
              />
            </Row>
          </>
        )}
      </Panel>
      {activeTab === "groups" && (
        <Panel>
          <CardHeading
            icon="list"
            title="Limit groups"
            detail="Pause or resume several limits together."
          />
          <Row>
            <Btn
              primary
              icon="plus"
              title="New group"
              onPress={() => editGroup()}
            />
          </Row>
          {groups.length === 0 && <Label small>No groups yet.</Label>}
          {groups.map((g) => (
            <Panel key={g.id} title={g.name}>
              <Label>
                {
                  entries.filter((entry) => g.limitIds.includes(entry.rule.id))
                    .length
                }{" "}
                limits • {g.enabled ? "Enabled" : "Paused"}
              </Label>
              <Row>
                <Btn title="Edit" onPress={() => editGroup(g)} />
                <Btn
                  title={g.enabled ? "Pause" : "Resume"}
                  onPress={() =>
                    write([groupRow({ ...g, enabled: !g.enabled })])
                  }
                />
                <Btn
                  title="Remove"
                  onPress={() =>
                    void confirm({
                      tone: "danger",
                      icon: "delete",
                      title: "Remove this group?",
                      description:
                        "The limits in this group stay active. Only the group itself is removed.",
                      details: [
                        { label: "Group", value: g.name },
                        {
                          label: "Limits",
                          value: String(
                            entries.filter((entry) =>
                              g.limitIds.includes(entry.rule.id),
                            ).length,
                          ),
                        },
                      ],
                      confirmLabel: "Remove group",
                      cancelLabel: "Keep group",
                      onConfirm: () => write([groupRow(g, true)]),
                    })
                  }
                />
              </Row>
            </Panel>
          ))}
        </Panel>
      )}
      {activeTab === "limits" && draft?.period === activePeriod && (
        <ActionSheet
          busy={busy}
          closeLabel="Close limit"
          onClose={() => setDraft(null)}
          title={
            entries.some((e) => e.rule.id === draft.id)
              ? "Edit limit"
              : "New " + periodLabel(draft.period) + " limit"
          }
        >
          <Row>
            {(["app", "category"] as const).map((kind) => (
              <Btn
                key={kind}
                title={kind === "app" ? "App" : "Category"}
                selected={draft.kind === kind}
                onPress={() => {
                  if (kind !== draft.kind) {
                    change({ kind, target: null, block: false });
                    setQuery("");
                  }
                }}
              />
            ))}
          </Row>
          <Label>
            {draft.target
              ? "Selected · " + draft.target.label
              : "Choose a target on this device"}
          </Label>
          <SheetField
            label={draft.kind === "app" ? "Find an app" : "Find a category"}
            value={query}
            onChangeText={setQuery}
          />
          {matching.map((choice) => (
            <ActionRow
              key={choice.target}
              icon={draft.kind === "app" ? "apps" : "list"}
              packageName={draft.kind === "app" ? choice.target : undefined}
              title={choice.label}
              selected={draft.target?.target === choice.target}
              onPress={() => {
                if (draft.target?.target !== choice.target)
                  change({ target: choice, block: false });
              }}
            />
          ))}
          {!matching.length && (
            <Label small>
              {choices.length
                ? "No matches."
                : "Tracked apps appear here after Android records activity. You can save this limit and choose its app later."}
            </Label>
          )}
          <SheetField
            label={periodLabel(draft.period) + " limit in minutes"}
            keyboardType="number-pad"
            value={draft.minutes}
            onChangeText={(minutes) => change({ minutes })}
          />
          <SheetField
            label="Grace minutes before the 80% warning"
            keyboardType="number-pad"
            value={draft.graceMinutes}
            onChangeText={(graceMinutes) => change({ graceMinutes })}
          />
          <Label small>
            Weekday allowances are optional. Leave a day blank to use the
            standard limit.
          </Label>
          {draft.dayOverrides.map((day) => (
            <SheetField
              key={day.dayOfWeek}
              label={DAYS_OF_WEEK[day.dayOfWeek].name + " allowance in minutes"}
              value={day.minutes}
              onChangeText={(minutes) =>
                change({
                  dayOverrides: draft.dayOverrides.map((override) =>
                    override.dayOfWeek === day.dayOfWeek
                      ? { ...override, minutes }
                      : override,
                  ),
                })
              }
              keyboardType="number-pad"
            />
          ))}
          <Row>
            <Btn
              title={draft.enabled ? "Limit enabled" : "Limit paused"}
              selected={draft.enabled}
              onPress={() => change({ enabled: !draft.enabled })}
            />
            <Btn
              title="Warn at 80%"
              selected={draft.warn}
              onPress={() => change({ warn: !draft.warn })}
            />
          </Row>
          {draft.period === "daily" &&
            !!draft.target &&
            status?.restrictionSupported && (
              <>
                <SettingsToggle
                  title="Block when limit is reached"
                  icon="system"
                  enabled={draft.block}
                  onChange={(block) => change({ block })}
                />
                <Label small>
                  {draft.block
                    ? "Blocking applies after measured usage reaches the allowance. A pause or confirmed extension can restore access."
                    : "Advisory mode keeps apps available and shows your usage progress."}
                </Label>
                {draft.block && !status.restrictionConnected && (
                  <RestrictionAccess status={status} />
                )}
                {draft.block && (!status.granted || !status.enabled) && (
                  <Label small>
                    Connect and enable Usage Access before Android can enforce
                    this limit.
                  </Label>
                )}
              </>
            )}
          <Row>
            <Btn primary title="Save limit" disabled={busy} onPress={save} />
            <Btn
              title="Cancel"
              disabled={busy}
              onPress={() => setDraft(null)}
            />
          </Row>
        </ActionSheet>
      )}
      {activeTab === "groups" && groupDraft && (
        <ActionSheet
          title={groups.some((g) => g.id === groupDraft.id) ? "Edit group" : "New group"}
          busy={busy}
          closeLabel="Close group"
          onClose={() => setGroupDraft(null)}
        >
          <SheetField
            label="Group name"
            value={groupDraft.name}
            onChangeText={(name) => setGroupDraft({ ...groupDraft, name })}
          />
          <Label small>Select limits to include in this group:</Label>
          {sortedEntries.map((entry) => (
            <Row key={entry.rule.id}>
              <Btn
                title={entry.binding?.label ?? entry.rule.targetKind}
                selected={groupDraft.limitIds.includes(entry.rule.id)}
                onPress={() => {
                  const newIds = groupDraft.limitIds.includes(entry.rule.id)
                    ? groupDraft.limitIds.filter((id) => id !== entry.rule.id)
                    : [...groupDraft.limitIds, entry.rule.id];
                  setGroupDraft({ ...groupDraft, limitIds: newIds });
                }}
              />
            </Row>
          ))}
          <Row>
            <Btn
              title={groupDraft.enabled ? "Enabled" : "Paused"}
              selected={groupDraft.enabled}
              onPress={() =>
                setGroupDraft({ ...groupDraft, enabled: !groupDraft.enabled })
              }
            />
          </Row>
          <Row>
            <Btn primary title="Save" disabled={busy} onPress={saveGroup} />
            <Btn
              title="Cancel"
              disabled={busy}
              onPress={() => setGroupDraft(null)}
            />
          </Row>
        </ActionSheet>
      )}
      {activeTab === "limits" &&
        periodEntries.map(({ rule, binding, pausedByGroup }) => {
          const active = rule.enabled && !pausedByGroup;
          const progress = binding
            ? limitProgress(rule, binding, days, today)
            : null;
          return (
            <Panel key={rule.id}>
              <CardHeading
                icon={rule.targetKind === "app" ? "apps" : "list"}
                packageName={
                  rule.targetKind === "app" ? binding?.target : undefined
                }
                title={
                  binding?.label ?? "Unbound " + rule.targetKind + " limit"
                }
              />
              <Label>
                {periodLabel(rule.period)}: {rule.minutes} min •{" "}
                {!rule.enabled
                  ? "Paused"
                  : pausedByGroup
                    ? "Paused by group"
                    : "Enabled"}
                {rule.warnAt80 ? " · 80% warning" : ""}
                {rule.graceMinutes > 0 &&
                  " · " + rule.graceMinutes + " min grace"}
              </Label>
              {binding && rule.period === "daily" && (
                <Label small>
                  {binding.blockWhenReached && status?.restrictionSupported
                    ? !active
                      ? "Blocking paused"
                      : status?.restrictionConnected &&
                          status.granted &&
                          status.enabled
                        ? "Blocking enabled · at the daily limit"
                        : "Blocking chosen · device access needed"
                    : "Advisory limit"}
                </Label>
              )}
              {!binding ? (
                <Label small>
                  Choose a target on this device to activate this rule.
                </Label>
              ) : !progress || progress.coverage === "unavailable" ? (
                <Label small>No usage data for this period.</Label>
              ) : (
                <>
                  <Label>
                    {duration(progress.usedMs)} of {duration(progress.budgetMs)}{" "}
                    used
                    {progress.coverage === "partial"
                      ? " · partial coverage"
                      : ""}
                  </Label>
                  <ProgressMeter
                    value={progress.usedMs / progress.budgetMs}
                    label={periodLabel(rule.period) + " limit used"}
                    warning={active && progress.threshold === 100}
                  />
                  {active && progress.threshold === 100 && (
                    <Label bold>{periodLabel(rule.period)} limit reached</Label>
                  )}
                  {active &&
                    rule.warnAt80 &&
                    progress.threshold === 80 &&
                    (rule.graceMinutes > 0 ? (
                      <Label>
                        80% warning · {rule.graceMinutes}-minute grace elapsed
                      </Label>
                    ) : (
                      <Label>80% of this limit used</Label>
                    ))}
                  {progress.extended && (
                    <Label small>
                      Today&apos;s 10-minute extension is active.
                    </Label>
                  )}
                  {active &&
                    progress.threshold === 100 &&
                    !progress.extended && (
                      <Btn
                        title="Extend by 10 minutes"
                        onPress={() =>
                          void confirm({
                            tone: "info",
                            icon: "time",
                            title: "Add 10 minutes?",
                            description:
                              "Each limit has one extension per local day. The extra time applies now.",
                            details: [
                              {
                                label: "Limit",
                                value: binding?.label ?? rule.targetKind,
                              },
                              {
                                label: "Allowance",
                                value:
                                  periodLabel(rule.period) +
                                  " · " +
                                  rule.minutes +
                                  " min",
                              },
                            ],
                            confirmLabel: "Add 10 minutes",
                            cancelLabel: "Not now",
                            onConfirm: async () => {
                              const date = dayKey(new Date());
                              await mutateRows((rows) => {
                                const current = boundLimits(rows).find(
                                  (e) => e.rule.id === rule.id,
                                );
                                if (
                                  !current?.binding ||
                                  !current.rule.enabled ||
                                  current.pausedByGroup ||
                                  (current.binding.extendedDate !== null &&
                                    current.binding.extendedDate >= date)
                                )
                                  return [];
                                return [
                                  bindingRow({
                                    ...current.binding,
                                    extendedDate: date,
                                  }),
                                ];
                              });
                            },
                          })
                        }
                      />
                    )}
                </>
              )}
              <Row>
                <Btn
                  title={binding ? "Edit limit" : "Choose target"}
                  onPress={() => edit({ rule, binding, pausedByGroup })}
                />
                <Btn
                  title={rule.enabled ? "Pause" : "Resume"}
                  onPress={() =>
                    write([ruleRow({ ...rule, enabled: !rule.enabled })])
                  }
                />
                <Btn
                  title="Remove limit"
                  onPress={() =>
                    void confirm({
                      tone: "danger",
                      icon: "delete",
                      title: "Remove this limit?",
                      description:
                        "The allowance and its group membership are removed. Usage history stays on this device.",
                      details: [
                        {
                          label: "Limit",
                          value: binding?.label ?? "Unbound " + rule.targetKind,
                        },
                        {
                          label: "Allowance",
                          value:
                            periodLabel(rule.period) +
                            " · " +
                            rule.minutes +
                            " min",
                        },
                        ...(binding?.blockWhenReached
                          ? [{ label: "Blocking", value: "On" }]
                          : []),
                      ],
                      confirmLabel: "Remove limit",
                      cancelLabel: "Keep limit",
                      onConfirm: async () => {
                        await mutateRows((rows) => [
                          ruleRow(rule, true),
                          ...(binding ? [bindingRow(binding, true)] : []),
                          ...boundLimitGroups(rows)
                            .filter((group) => group.limitIds.includes(rule.id))
                            .map((group) =>
                              groupRow({
                                ...group,
                                limitIds: group.limitIds.filter(
                                  (id) => id !== rule.id,
                                ),
                              }),
                            ),
                        ]);
                        if (draft?.id === rule.id) setDraft(null);
                      },
                    })
                  }
                />
              </Row>
            </Panel>
          );
        })}
    </>
  );
}
