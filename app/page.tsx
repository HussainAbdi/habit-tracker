"use client";

import { useEffect, useState, useMemo, useCallback } from "react";
import { Calendar, EditHabitSheet, HapticTrigger } from "./components";
import { fetchHabits, syncHabit } from "@/lib/api";
import { triggerHaptic } from "@/lib/utils";
import { DATES_STORAGE_KEY, HABIT_NAMES, HabitName, emptyHabitDates } from "@/lib/constants";
import type { AllHabitCompletedDates, HiddenHabits } from "@/lib/types";

// =============================================================================
// Main Page Component
// =============================================================================

export default function Home() {
  // ---------------------------------------------------------------------------
  // State
  // ---------------------------------------------------------------------------
  const [selectedHabit, setSelectedHabit] = useState<HabitName>(HABIT_NAMES[0]);
  const [allHabitCompletedDates, setAllHabitCompletedDates] = useState<AllHabitCompletedDates>(emptyHabitDates);
  const [hiddenHabits, setHiddenHabits] = useState<HiddenHabits>({});
  const [editSheet, setEditSheet] = useState({
    isOpen: false,
    date: "",
    value: "",
    notes: ""
  });

  // A habit whose sheet columns are missing stays in the arrow cycle but is greyed out with a warning
  const missingHeaders = hiddenHabits[selectedHabit];
  const activeHabit: HabitName | undefined = missingHeaders ? undefined : selectedHabit;

  // Memoize completed dates as a Set for O(1) lookup in Calendar
  const completedDatesSet = useMemo(
    () => new Set(activeHabit ? allHabitCompletedDates[activeHabit].map(entry => entry.date) : []),
    [allHabitCompletedDates, activeHabit]
  );

  // ---------------------------------------------------------------------------
  // Data Loading
  // ---------------------------------------------------------------------------

  useEffect(() => {
    const loadHabits = async () => {
      const { allHabitCompletedDates: habits, hiddenHabits: hidden } = await fetchHabits();
      Object.entries(hidden).forEach(([habit, missing]) =>
        console.warn(`${habit} has no data source: sheet is missing column header(s) ${missing!.join(", ")}`));
      setAllHabitCompletedDates(habits);
      setHiddenHabits(hidden);
      // Open on the first habit that works
      setSelectedHabit(prev => (hidden[prev] ? HABIT_NAMES.find(h => !hidden[h]) ?? prev : prev));
    };

    loadHabits();
  }, []);

  // Persist to localStorage whenever completedDates changes
  useEffect(() => {
    localStorage.setItem(DATES_STORAGE_KEY, JSON.stringify(allHabitCompletedDates));
  }, [allHabitCompletedDates]);

  // ---------------------------------------------------------------------------
  // Handlers
  // ---------------------------------------------------------------------------

  const syncOrRevert = useCallback(async (
    previous: AllHabitCompletedDates,
    ...args: Parameters<typeof syncHabit>
  ) => {
    const error = await syncHabit(...args);
    if (error) {
      setAllHabitCompletedDates(previous);
      alert(error);
    }
  }, []);

  const handleDateClick = useCallback((habitDate: string) => {
    if (!activeHabit) return;
    const entry = allHabitCompletedDates[activeHabit].find(e => e.date === habitDate);

    if (entry) {
      // Already completed - open edit sheet
      setEditSheet({
        isOpen: true,
        date: habitDate,
        value: entry.value,
        notes: entry.notes
      });
    } else {
      // Not completed - instantly mark as complete
      triggerHaptic();
      setAllHabitCompletedDates(prev => ({ ...prev, [activeHabit]: [...prev[activeHabit], { date: habitDate, value: "y", notes: "" }] }));
      syncOrRevert(allHabitCompletedDates, activeHabit, habitDate, true, "y");
    }
  }, [allHabitCompletedDates, activeHabit, syncOrRevert]);

  const handleSave = useCallback((value: string, notes: string) => {
    const { date } = editSheet;
    if (!activeHabit) return;

    setAllHabitCompletedDates(prev =>
      ({ ...prev, [activeHabit]: prev[activeHabit].map(entry =>
        entry.date === date ? { ...entry, value, notes } : entry
      )})
    );

    syncOrRevert(allHabitCompletedDates, activeHabit, date, true, value, notes);
    setEditSheet(prev => ({ ...prev, isOpen: false }));
  }, [editSheet, allHabitCompletedDates, activeHabit, syncOrRevert]);

  const handleRemove = useCallback(() => {
    const { date } = editSheet;
    if (!activeHabit) return;

    setAllHabitCompletedDates(prev => ({ ...prev, [activeHabit]: prev[activeHabit].filter(entry => entry.date !== date) }));
    syncOrRevert(allHabitCompletedDates, activeHabit, date, false);
    setEditSheet(prev => ({ ...prev, isOpen: false }));
  }, [editSheet, allHabitCompletedDates, activeHabit, syncOrRevert]);

  const handleCloseSheet = useCallback(() => {
    setEditSheet(prev => ({ ...prev, isOpen: false }));
  }, []);

  const stepHabit = useCallback((step: number) => {
    setSelectedHabit(prev => {
      const i = HABIT_NAMES.indexOf(prev);
      return HABIT_NAMES[(i + step + HABIT_NAMES.length) % HABIT_NAMES.length];
    });
  }, []);
  const goToPrevHabit = useCallback(() => stepHabit(-1), [stepHabit]);
  const goToNextHabit = useCallback(() => stepHabit(1), [stepHabit]);

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 overflow-hidden">
      <HapticTrigger />

      <header className={`flex justify-center text-5xl mt-4 ${missingHeaders ? "text-slate-500" : ""}`}>
        {selectedHabit} Habit
      </header>
      {missingHeaders && (
        <p role="alert" className="mx-4 sm:mx-auto mt-4 max-w-3xl rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-2 text-center text-amber-300">
          ⚠️ {selectedHabit} has no data source: the sheet is missing {missingHeaders.map(h => `"${h}"`).join(", ")}. Add {missingHeaders.length > 1 ? "these headers" : "this header"} to row 1 of the sheet to connect it.
        </p>
      )}

      <main className="px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto">
        <Calendar
          completedDates={completedDatesSet}
          onDateClick={handleDateClick}
          onPrevHabit={goToPrevHabit}
          onNextHabit={goToNextHabit}
          disabled={!!missingHeaders}
        />
      </main>

      <EditHabitSheet
        isOpen={editSheet.isOpen}
        date={editSheet.date}
        initialValue={editSheet.value}
        initialNotes={editSheet.notes}
        onSave={handleSave}
        onRemove={handleRemove}
        onClose={handleCloseSheet}
      />
    </div>
  );
}
