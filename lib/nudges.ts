import type { HabitName } from "./constants";

// Habits that get nudges. Add Software here to turn its nudges and warnings on.
export const NUDGE_HABITS: Partial<Record<HabitName, { action: string }>> = {
  Gym: { action: "Put on gym socks" },
  Music: { action: "Open Ableton" },
};

export const NUDGE_TIMEZONE = "America/Toronto";

export type Nudge =
  | { habit: HabitName; status: "streak"; days: number; message: string }
  | { habit: HabitName; status: "warning"; daysSinceLast: number | null; message: string };

/** YYYY-MM-DD for `now` in the given IANA timezone. */
export const dateInZone = (now: Date, timeZone: string): string =>
  new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);

const addDays = (date: string, days: number): string => {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

/**
 * Nudge for one habit on `today`, or null if it's done today or not a nudge habit.
 * "warning" matches the sheet's ⚠️ column: yesterday and today both not done.
 */
export const getNudge = (habit: HabitName, completedDates: Set<string>, today: string): Nudge | null => {
  const config = NUDGE_HABITS[habit];
  if (!config || completedDates.has(today)) return null;

  const yesterday = addDays(today, -1);
  if (completedDates.has(yesterday)) {
    let days = 0;
    while (completedDates.has(addDays(yesterday, -days))) days++;
    return { habit, status: "streak", days, message: `${habit}: keep your ${days}-day streak going — ${config.action}` };
  }

  const lastDone = [...completedDates].filter(d => d < today).sort().pop();
  const daysSinceLast = lastDone
    ? Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${lastDone}T00:00:00Z`)) / 864e5)
    : null;
  const message = daysSinceLast !== null && daysSinceLast > 2
    ? `⚠️ ${habit}: ${daysSinceLast} days since last ${habit} — get back on track: ${config.action}`
    : `⚠️ ${habit} 2-day warning — get back on track: ${config.action}`;
  return { habit, status: "warning", daysSinceLast, message };
};
