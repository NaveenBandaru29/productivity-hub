import { createContext, useContext } from "react";
import type { Item } from "./model";

// Share the same date and occurrences across the dashboard, including at midnight.
export const TodayAgenda = createContext<{
  today: string;
  items: Item[];
  open: number;
} | null>(null);

export function useTodayAgenda() {
  const agenda = useContext(TodayAgenda);
  if (!agenda) throw new Error("Today widgets require a dashboard agenda.");
  return agenda;
}
