import { HABIT_NAMES, HabitName } from "./constants";

export class SheetLayoutError extends Error {}

type Column = { index: number; letter: string };
export type SheetColumns = {
  date: Column;
  habits: Record<HabitName, { value: Column; done: Column; notes: Column }>;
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
  const missing: string[] = [];
  const column = (name: string): Column => {
    const index = headers.indexOf(name);
    if (index === -1) missing.push(name);
    return { index, letter: columnLetter(index) };
  };

  const date = column("Date");
  const habits = Object.fromEntries(HABIT_NAMES.map(habit => {
    const h = habitHeaders(habit);
    return [habit, { value: column(h.value), done: column(h.done), notes: column(h.notes) }];
  })) as SheetColumns["habits"];

  if (missing.length) {
    throw new SheetLayoutError(`Sheet is missing column header(s): ${missing.map(m => `"${m}"`).join(", ")}`);
  }
  return { date, habits };
};
