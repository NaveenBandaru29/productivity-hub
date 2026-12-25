import { ExpenseInsights, ExpenseWidget } from "../expenses/screen";
import { HomeShortcuts } from "./home-shortcuts";
import { QuickCapture } from "../notes/capture";
import type { ComponentType } from "react";
import type { Href } from "expo-router";
import type { Hue } from "./design";
import type { IconName } from "./icons";
import type { SymbolName } from "./symbols";
import { weeklyMetrics, type WeeklyMetric } from "../insights/metrics";
import { WaterWidget, WaterInsights } from "../water/screen";
import { StepWidget, StepInsights } from "../steps/screen";
import {
  WellbeingWidget,
  FocusShortcut,
  WellbeingInsights,
} from "../wellbeing/contributions";
import { TodayWidget, CompletionInsights } from "../reminders/screens";
import { TodoWidget, TodoInsights } from "../todo/screen";
import { PomodoroWidget, PomodoroInsights } from "../pomodoro/screen";
import { PlannerWidget, PlannerInsights } from "../planner/screen";
export interface HubModule {
  id: string;
  name: string;
  description: string;
  icon: IconName & SymbolName;
  hue: Hue;
  shortName?: string;
  entry: Href;
  widgets: { id: string; title: string; render: ComponentType }[];
  shortcuts: { id: string; title: string; render: ComponentType }[];
  /** The detailed report shown under the Insights overview. */
  insights?: ComponentType;
  /** The day-by-day number the Insights overview compares week on week. */
  weekly?: WeeklyMetric;
}
export const modules: HubModule[] = [
  {
    id: "reminders",
    name: "Reminders",
    description: "Plan upcoming reminders and see what’s due today.",
    icon: "checklist",
    hue: "blue",
    entry: "/reminders",
    widgets: [
      {
        id: "reminders.today",
        title: "Today's reminders",
        render: TodayWidget,
      },
    ],
    shortcuts: [
      {
        id: "reminders.shortcuts",
        title: "Reminder shortcuts",
        render: HomeShortcuts,
      },
    ],
    insights: CompletionInsights,
    weekly: weeklyMetrics.reminders,
  },
  {
    id: "calendar",
    name: "Calendar and Daily Planner",
    shortName: "Calendar",
    description: "See events, reminders and tasks by day, and plan your priorities.",
    icon: "calendar",
    hue: "violet",
    entry: "/calendar",
    widgets: [{ id: "planner.today", title: "Today's plan", render: PlannerWidget }],
    shortcuts: [],
    insights: PlannerInsights,
    weekly: weeklyMetrics.calendar,
  },
  {
    id: "todo",
    name: "To-do",
    description: "Keep a task list with due dates, priorities and steps.",
    icon: "check",
    hue: "green",
    entry: "/todo",
    widgets: [{ id: "todo.today", title: "Tasks due today", render: TodoWidget }],
    shortcuts: [],
    insights: TodoInsights,
    weekly: weeklyMetrics.todo,
  },
  {
    id: "pomodoro",
    name: "Pomodoro",
    description: "Work in focused rounds with timed breaks in between.",
    icon: "timer",
    hue: "coral",
    entry: "/pomodoro",
    widgets: [
      { id: "pomodoro.timer", title: "Pomodoro timer", render: PomodoroWidget },
    ],
    shortcuts: [],
    insights: PomodoroInsights,
    weekly: weeklyMetrics.pomodoro,
  },
  {
    id: "wellbeing",
    name: "Digital Wellbeing",
    description: "Review screen time, set limits, and make time for focus.",
    icon: "wellbeing",
    hue: "teal",
    entry: "/wellbeing",
    widgets: [
      {
        id: "wellbeing.today",
        title: "Screen time today",
        render: WellbeingWidget,
      },
    ],
    shortcuts: [
      { id: "wellbeing.focus", title: "Start focus", render: FocusShortcut },
    ],
    insights: WellbeingInsights,
    weekly: weeklyMetrics.wellbeing,
  },
  {
    id: "water",
    name: "Water Intake Tracker",
    shortName: "Water Tracker",
    description: "Log a drink and track your daily water intake.",
    icon: "water",
    hue: "sky",
    entry: "/water",
    widgets: [{ id: "water.today", title: "Water today", render: WaterWidget }],
    shortcuts: [],
    insights: WaterInsights,
    weekly: weeklyMetrics.water,
  },
  {
    id: "steps",
    name: "Step Tracker",
    shortName: "Steps",
    description: "Count your daily steps and see how your week compares.",
    icon: "steps",
    hue: "olive",
    entry: "/steps",
    widgets: [{ id: "steps.today", title: "Steps today", render: StepWidget }],
    shortcuts: [],
    insights: StepInsights,
    weekly: weeklyMetrics.steps,
  },
  {
    id: "expenses",
    name: "Finance",
    shortName: "Finance",
    description: "Track spending, income, transfers and balances across your accounts.",
    icon: "wallet",
    hue: "amber",
    entry: "/expenses",
    widgets: [{ id: "expenses.today", title: "Spent today", render: ExpenseWidget }],
    shortcuts: [],
    insights: ExpenseInsights,
    weekly: weeklyMetrics.expenses,
  },
  {
    id: "notes",
    name: "Notes",
    description: "Capture a thought, keep a checklist, or return to an idea.",
    icon: "note",
    hue: "rose",
    entry: "/notes",
    widgets: [],
    shortcuts: [
      { id: "notes.capture", title: "Quick Thought", render: QuickCapture },
    ],
  },
];
export const widgets = modules.flatMap((m) => [...m.widgets, ...m.shortcuts]);

/** The Apps page's shelves, by what a tool helps with. */
export const shelves = [
  { title: "Plan your day", ids: ["reminders", "calendar", "todo"] },
  { title: "Find your focus", ids: ["pomodoro", "wellbeing"] },
  { title: "Look after yourself", ids: ["water", "steps"] },
  { title: "Keep track", ids: ["expenses", "notes"] },
].map(({ title, ids }) => ({
  title,
  apps: ids.map((id) => modules.find((m) => m.id === id)!),
}));
