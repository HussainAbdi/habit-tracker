import type { HabitsResponse } from "./types";
import { HabitName, emptyHabitDates } from "./constants";

// =============================================================================
// Habit API
// =============================================================================

const API_BASE = "/api/habit";

/**
 * Fetch all completed habits from the server
 */
export const fetchHabits = async (): Promise<HabitsResponse> => {
  try {
    const res = await fetch(API_BASE);
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const data = await res.json() as HabitsResponse;
    return {
      allHabitCompletedDates: { ...emptyHabitDates(), ...data.allHabitCompletedDates },
      invalidHabits: data.invalidHabits ?? {},
    };
  } catch (err) {
    console.error("Failed to fetch habits", err);
    return { allHabitCompletedDates: emptyHabitDates(), invalidHabits: {} };
  }
};

/**
 * Sync a habit entry to the server. Returns null on success, or an error message.
 */
export const syncHabit = async (
  habitName: HabitName,
  date: string,
  completed: boolean,
  value?: string,
  notes?: string
): Promise<string | null> => {
  try {
    const res = await fetch(API_BASE, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ habitName, date, completed, value, notes })
    });
    if (res.ok) return null;
    const body = await res.json().catch(() => ({})) as { error?: string };
    return body.error ?? `Save failed (HTTP ${res.status})`;
  } catch (err) {
    console.error("Failed to sync habit", err);
    return "Save failed: couldn't reach the server";
  }
};
