import { HABIT_NAMES, HabitName } from "./constants";
import type { InvalidHabits } from "./types";

export class SheetLayoutError extends Error {}

type Column = { index: number; letter: string };
type HabitColumns = { value: Column; done: Column; notes: Column };
export type SheetColumns = {
  date: Column;
  habits: Partial<Record<HabitName, HabitColumns>>;
  invalid: InvalidHabits;
};

// Columns are found by header so they can be moved or added in the sheet without breaking the app.
export const habitHeaders = (habit: HabitName) => ({
  value: `${habit} Min`,
  done: `${habit} Done`,
  notes: `${habit} Notes`,
});

export const columnLetter = (index: number): string => {
  let letter = "";
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) {
    letter = String.fromCharCode(65 + ((n - 1) % 26)) + letter;
  }
  return letter;
};

// Shared by the server log, the save error and the in-app warning so the wording matches everywhere
export const invalidSourceMessage = (habit: string, problems: string[]) =>
  `${habit} has an invalid data source: ${problems.join("; ")}`;

export const findColumns = (headerRow: string[]): SheetColumns => {
  const positions = new Map<string, number[]>();
  headerRow.forEach((h, i) => {
    const name = (h ?? "").trim();
    positions.set(name, [...(positions.get(name) ?? []), i]);
  });

  // A header must appear exactly once; otherwise we'd be guessing which column holds the data
  const lookup = (name: string): { column?: Column; problem?: string } => {
    const found = positions.get(name) ?? [];
    if (found.length === 0) return { problem: `can't find header "${name}"` };
    if (found.length > 1) return { problem: `header "${name}" is in more than one column (${found.map(columnLetter).join(", ")})` };
    return { column: { index: found[0], letter: columnLetter(found[0]) } };
  };

  const date = lookup("Date");
  if (!date.column) throw new SheetLayoutError(`Sheet has an invalid layout: ${date.problem}`);

  const columns: SheetColumns = { date: date.column, habits: {}, invalid: {} };
  for (const habit of HABIT_NAMES) {
    const names = habitHeaders(habit);
    const value = lookup(names.value), done = lookup(names.done), notes = lookup(names.notes);
    if (value.column && done.column && notes.column) {
      columns.habits[habit] = { value: value.column, done: done.column, notes: notes.column };
    } else {
      columns.invalid[habit] = [value, done, notes].flatMap(r => (r.problem ? [r.problem] : []));
    }
  }
  return columns;
};
