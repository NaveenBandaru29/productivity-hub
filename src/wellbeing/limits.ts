import { z } from "zod";
import type { Row } from "../hub/backup";
import { dateSchema } from "../reminders/model";
import { periodDates } from "./reports";
import type { UsageDay } from "./usage";
import { localDay } from "../reminders/model";

// Day override for specific days of the week
export const dayOverrideSchema = z.object({
  dayOfWeek: z.number().int().min(0).max(6), // 0=Sun, 6=Sat
  minutes: z.number().int().min(1).max(1440),
});
export type DayOverride = z.infer<typeof dayOverrideSchema>;

// Period types for limits
export type LimitPeriod = "daily" | "weekly" | "monthly";

// Limit group for applying same limit to multiple targets
export const limitGroupSchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(1).max(50),
  limitIds: z.array(z.string().uuid()).refine(ids => new Set(ids).size === ids.length),
  enabled: z.boolean(),
});
export type LimitGroup = z.infer<typeof limitGroupSchema>;

export const limitSchema = z.object({
  id: z.string().uuid(),
  targetKind: z.enum(["app", "category"]),
  minutes: z.number().int().min(1).max(1440),
  enabled: z.boolean(),
  warnAt80: z.boolean(),
  period: z.enum(["daily", "weekly", "monthly"]).default("daily"),
  graceMinutes: z.number().int().min(0).max(1440).default(0),
  dayOverrides: z.array(dayOverrideSchema).default([]),
});
export const limitBindingSchema = z.object({
  ruleId: z.string().uuid(),
  target: z.string().trim().min(1),
  label: z.string().trim().min(1),
  extendedDate: dateSchema.nullable(),
  blockWhenReached: z.boolean().optional(),
});
export type Limit = z.infer<typeof limitSchema>;
export type LimitBinding = z.infer<typeof limitBindingSchema>;

// Returns the effective minutes for a given date, considering day overrides
export function getEffectiveMinutes(rule: Limit, date: string): number {
  const d = localDay(date);
  const dayOfWeek = d.getDay(); // 0=Sun, 6=Sat
  const override = rule.dayOverrides.find((o) => o.dayOfWeek === dayOfWeek);
  return override?.minutes ?? rule.minutes;
}

const reportPeriod = { daily: "today", weekly: "week", monthly: "month" } as const;

export function elapsedLimitDates(period: LimitPeriod, date: string) {
  return periodDates(reportPeriod[period], date);
}

export function limitProgress(
  rule: Limit,
  binding: LimitBinding,
  day: UsageDay,
): ReturnType<typeof periodProgress>;
export function limitProgress(
  rule: Limit,
  binding: LimitBinding,
  days: readonly UsageDay[],
  referenceDate: string,
): ReturnType<typeof periodProgress>;
export function limitProgress(
  rule: Limit, binding: LimitBinding, usage: UsageDay | readonly UsageDay[], date?: string,
) {
  if ("date" in usage) return periodProgress(rule, binding, [usage], usage.date);
  if (!date) throw new Error("A reference date is required for a usage period.");
  return periodProgress(rule, binding, usage, date);
}

function periodProgress(rule: Limit, binding: LimitBinding, days: readonly UsageDay[], date: string) {
  const expected = new Set(elapsedLimitDates(rule.period, date));
  const observed = days.filter(day => expected.has(day.date) && day.coverage !== "unavailable");
  const coverage = observed.length === 0 ? "unavailable"
    : observed.length === expected.size && observed.every(day => day.coverage === "complete")
      ? "complete" : "partial";
  let usedMs = 0;
  for (const day of observed) {
    for (const app of day.apps) {
      const target = rule.targetKind === "app" ? app.packageName : app.category;
      if (target === binding.target) usedMs += app.durationMs;
    }
  }
  const effectiveMinutes = getEffectiveMinutes(rule, date);
  const extended = binding.extendedDate === date;
  const budgetMs = (effectiveMinutes + (extended ? 10 : 0)) * 60000;
  const graceMs = rule.graceMinutes * 60000;
  const threshold = usedMs >= budgetMs ? 100 : usedMs >= budgetMs * 0.8 + graceMs ? 80 : 0;
  return { coverage, usedMs, effectiveMinutes, extended, budgetMs, graceMs, threshold };
}

export function boundLimits(rows: readonly Row[]) {
  const pausedIds = new Set(boundLimitGroups(rows).filter(group => !group.enabled).flatMap(group => group.limitIds));
  const bindings = new Map<string, LimitBinding>();
  for (const row of rows) {
    if (row.kind === "wellbeing.binding" && !row.deleted)
      bindings.set(row.id, row.value);
  }
  return rows.flatMap((row) =>
    row.kind === "wellbeing.limit" && !row.deleted
      ? [{ rule: row.value, binding: bindings.get(row.id), pausedByGroup: pausedIds.has(row.id) }]
      : [],
  );
}

export function boundLimitGroups(rows: readonly Row[]) {
  return rows.flatMap((row) =>
    row.kind === "wellbeing.limitGroup" && !row.deleted ? [row.value] : [],
  );
}

export function nativeLimitPolicy(rows: readonly Row[]) {
  return boundLimits(rows).flatMap(({ rule, binding, pausedByGroup }) =>
    binding && rule.enabled && !pausedByGroup && rule.period === "daily"
      ? [
          {
            id: rule.id,
            targetType: rule.targetKind,
            target: binding.target,
            minutes: rule.minutes,
            period: "daily" as const,
            graceMinutes: rule.graceMinutes,
            warnAt80: rule.warnAt80,
            dayOverrides: rule.dayOverrides,
            ...(binding.extendedDate && { extensionDay: binding.extendedDate }),
            ...(binding.blockWhenReached === true && { blockWhenReached: true }),
          },
        ]
      : [],
  );
}
