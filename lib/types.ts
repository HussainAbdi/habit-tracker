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

// Habits hidden because their sheet columns are missing, mapped to the missing header names
export type HiddenHabits = Partial<Record<HabitName, string[]>>;

export type HabitsResponse = {
  allHabitCompletedDates: AllHabitCompletedDates;
  hiddenHabits: HiddenHabits;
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
