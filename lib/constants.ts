// =============================================================================
// Application Constants
// =============================================================================

import type { AllHabitCompletedDates } from "./types";

// Habit Names
export const HABIT_NAMES = ["Sleep", "Music", "Gym", "Software"] as const;
export type HabitName = (typeof HABIT_NAMES)[number];

export const emptyHabitDates = (): AllHabitCompletedDates =>
  Object.fromEntries(HABIT_NAMES.map(habit => [habit, []])) as unknown as AllHabitCompletedDates;

// Date & Calendar
export const MONTH_NAMES = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
];

export const DAY_NAMES = [
  "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"
];

export const WEEKDAY_LABELS = ["M", "T", "W", "T", "F", "S", "S"];

// App Configuration
export const DATES_STORAGE_KEY = "habit-completedDates";
export const CLICKABLE_START_DATE = "2025-08-23";

// Checkmark colour by streak day (day 1 = first day of a run of consecutive days).
// Highest matching tier wins; add milestones here, e.g. { minDays: 30, className: "bg-purple-500 text-white" }.
export const STREAK_TIERS = [
  { minDays: 1, className: "bg-green-600 text-white" },
  { minDays: 3, className: "bg-amber-400 text-slate-950" },
] as const;

// Bottom Sheet - Drag thresholds
export const DRAG_VELOCITY_THRESHOLD = 500; // px/s - flick speed to trigger close
export const DRAG_DISTANCE_THRESHOLD = 150; // px - drag distance to trigger close
