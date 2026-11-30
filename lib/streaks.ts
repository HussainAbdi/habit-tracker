import { STREAK_TIERS } from "./constants";

const DAY_MS = 24 * 60 * 60 * 1000;
const toUtcDay = (date: string) => Date.parse(`${date}T00:00:00Z`) / DAY_MS;

/**
 * Maps each completed date (YYYY-MM-DD) to its day number within its run of
 * consecutive completed days: the first day of a run is 1, the next 2, ...
 */
export const getStreakDays = (completedDates: Iterable<string>): Map<string, number> => {
  const sorted = [...new Set(completedDates)].sort();
  const streakDays = new Map<string, number>();
  sorted.forEach((date, i) => {
    const prev = sorted[i - 1];
    const continues = prev !== undefined && toUtcDay(date) - toUtcDay(prev) === 1;
    streakDays.set(date, continues ? streakDays.get(prev)! + 1 : 1);
  });
  return streakDays;
};

export const getCheckmarkClass = (streakDay: number): string =>
  [...STREAK_TIERS].reverse().find(tier => streakDay >= tier.minDays)?.className
    ?? STREAK_TIERS[0].className;
