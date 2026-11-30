// =============================================================================
// Shared Types
// =============================================================================

import { HabitName } from "./constants";

export type AllHabitCompletedDates = {
  [habitName in HabitName]: {
    date: string;
    value: string;
    notes: string;
  }[];
};

// Habits whose sheet columns can't be used, mapped to what's wrong (e.g. `can't find header "Gym Notes"`)
export type InvalidHabits = Partial<Record<HabitName, string[]>>;

export type HabitsResponse = {
  allHabitCompletedDates: AllHabitCompletedDates;
  invalidHabits: InvalidHabits;
};

export type HabitEntry = {
  date: string;
  value: string;
  notes: string;
};

export type MonthData = {
  monthIndex: number; // 0-11
  year: number;
};

export type TimeUnit = "mins" | "hours";
