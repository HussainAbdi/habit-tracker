// =============================================================================
// Application Constants
// =============================================================================

import type { AllHabitCompletedDates } from "./types";

// Habit Names
export const HABIT_NAMES = ["Software", "Music", "Gym", "Sleep"] as const;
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

// Bottom Sheet - Drag thresholds
export const DRAG_VELOCITY_THRESHOLD = 500; // px/s - flick speed to trigger close
export const DRAG_DISTANCE_THRESHOLD = 150; // px - drag distance to trigger close
