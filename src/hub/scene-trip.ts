import type { Href } from "expo-router";
import { create } from "zustand";
import type { Rect } from "../insights/measure";
import type { Pose, SceneName } from "./scene";

/** A tool being opened from its picture. See `scene-travel.tsx`. */
export type Trip = {
  id: number;
  scene: SceneName;
  from: Rect;
  radius: number;
  /** Where the poster draws the object, in its own points. */
  pose: Pose;
  field: string;
  to: Href;
};
export const useTrip = create<{ trip: Trip | null; landed: boolean }>(() => ({
  trip: null,
  /** The opened page has been laid out, so the picture may let go. */
  landed: false,
}));

/**
 * Where each tool's paper starts below the status bar, so the picture lands
 * exactly on the real page. Pages correct these once they are measured.
 */
export const sceneHeights: Partial<Record<SceneName, number>> = {
  water: 380,
  expenses: 362,
  steps: 220,
  notes: 220,
  reminders: 220,
  wellbeing: 220,
};
