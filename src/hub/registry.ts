import { HomeShortcuts } from "./home-shortcuts";
import { QuickCapture } from "../notes/capture";
import type { ComponentType } from "react";
import type { Href } from "expo-router";
import type { IconName } from "./icons";
import type { SymbolName } from "./symbols";
import { WaterWidget, WaterInsights } from "../water/screen";
import {
  WellbeingWidget,
  FocusShortcut,
  WellbeingInsights,
} from "../wellbeing/contributions";
import { TodayWidget, CompletionInsights } from "../reminders/screens";
export interface HubModule {
  id: string;
  name: string;
  category: string;
  description: string;
  icon: IconName & SymbolName;
  iconTone?: "accent" | "success" | "tertiary";
  shortName?: string;
  entry: Href;
  widgets: { id: string; title: string; render: ComponentType }[];
  shortcuts: { id: string; title: string; render: ComponentType }[];
  insights?: ComponentType;
}
export const modules: HubModule[] = [
  {
    id: "reminders",
    name: "Reminders",
    category: "Planning",
    description: "Plan upcoming reminders and see what’s due today.",
    icon: "checklist",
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
  },
  {
    id: "wellbeing",
    name: "Digital Wellbeing",
    category: "Health & focus",
    description: "Review screen time, set limits, and make time for focus.",
    icon: "wellbeing",
    iconTone: "success",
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
  },
  {
    id: "water",
    name: "Water Intake Tracker",
    shortName: "Water Tracker",
    category: "Health",
    description: "Log a drink and track your daily water intake.",
    icon: "water",
    entry: "/water",
    widgets: [{ id: "water.today", title: "Water today", render: WaterWidget }],
    shortcuts: [],
    insights: WaterInsights,
  },
  {
    id: "notes",
    name: "Notes",
    category: "Writing",
    description: "Capture a thought, keep a checklist, or return to an idea.",
    icon: "note",
    iconTone: "tertiary",
    entry: "/notes",
    widgets: [],
    shortcuts: [
      { id: "notes.capture", title: "Quick Thought", render: QuickCapture },
    ],
  },
];
export const widgets = modules.flatMap((m) => [...m.widgets, ...m.shortcuts]);
