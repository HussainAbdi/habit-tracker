import { sheetsClient } from "./sheets";
import { HABIT_NAMES } from "./constants";
import type { AllHabitCompletedDates } from "./types";

// Sheet Columns:
// A: Date, B: Day, C: Software Min, D: Music Min, E: Gym Min,
// F: Software Done, G: Music Done, H: Gym Done, ... O: Notes
export const DATE_COL_INDEX = 0;
export const HABIT_CONFIG = {
  Software: {
    valueCol: { index: 2, letter: "C" },
    doneCol: { index: 5, letter: "F" },
    notesCol: { index: 14, letter: "O" },
  },
  Music: {
    valueCol: { index: 3, letter: "D" },
    doneCol: { index: 6, letter: "G" },
    notesCol: { index: 15, letter: "P" },
  },
  Gym: {
    valueCol: { index: 4, letter: "E" },
    doneCol: { index: 7, letter: "H" },
    notesCol: { index: 16, letter: "Q" },
  },
};

export const readSheetRows = async (): Promise<string[][]> => {
  const res = await sheetsClient.spreadsheets.values.get({
    spreadsheetId: process.env.GOOGLE_SHEETS_ID!,
    range: `${process.env.GOOGLE_SHEETS_SHEET_NAME!}!A2:T`,
  });
  return res.data.values ?? [];
};

export const parseCompletedDates = (rows: string[][]): AllHabitCompletedDates => {
  const result: AllHabitCompletedDates = { Software: [], Music: [], Gym: [] };
  for (const row of rows) {
    if (!row[DATE_COL_INDEX]) continue;
    for (const habitName of HABIT_NAMES) {
      const { doneCol, valueCol, notesCol } = HABIT_CONFIG[habitName];
      if (row[doneCol.index] === "1") {
        result[habitName].push({
          date: row[DATE_COL_INDEX],
          value: row[valueCol.index] ?? "",
          notes: row[notesCol.index] ?? "",
        });
      }
    }
  }
  return result;
};
