import { HABIT_NAMES, HabitName } from "./constants";

export class SheetLayoutError extends Error {}

type Column = { index: number; letter: string };
type HabitColumns = { value: Column; done: Column; notes: Column };
export type SheetColumns = {
  date: Column;
  habits: Partial<Record<HabitName, HabitColumns>>;
  // Habits whose columns aren't all in the sheet, with the headers that are missing
  hidden: Partial<Record<HabitName, string[]>>;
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

export const findColumns = (headerRow: string[]): SheetColumns => {
  const headers = headerRow.map(h => (h ?? "").trim());
  const find = (name: string): Column | undefined => {
    const index = headers.indexOf(name);
    return index === -1 ? undefined : { index, letter: columnLetter(index) };
  };

  const date = find("Date");
  if (!date) throw new SheetLayoutError('Sheet is missing column header: "Date"');

  const columns: SheetColumns = { date, habits: {}, hidden: {} };
  for (const habit of HABIT_NAMES) {
    const names = habitHeaders(habit);
    const value = find(names.value), done = find(names.done), notes = find(names.notes);
    if (value && done && notes) {
      columns.habits[habit] = { value, done, notes };
    } else {
      columns.hidden[habit] = Object.values(names).filter(name => !find(name));
    }
  }
  return columns;
};

export const describeHidden = (hidden: SheetColumns["hidden"]) =>
  Object.entries(hidden).map(([habit, missing]) =>
    `${habit} has no data source: sheet is missing column header(s) ${missing!.map(m => `"${m}"`).join(", ")}`);
