import { sheetsClient } from "@/lib/sheets";
import { NextResponse } from "next/server";
import { HABIT_NAMES, HabitName, emptyHabitDates } from "@/lib/constants";
import { SheetLayoutError, findColumns, invalidSourceMessage } from "@/lib/habitColumns";
import type { HabitsResponse } from "@/lib/types";

const SHEET_ID = process.env.GOOGLE_SHEETS_ID!;
const SHEET_NAME = process.env.GOOGLE_SHEETS_SHEET_NAME!;

// Row 1 holds headers ("Date", "<Habit> Min", "<Habit> Done", "<Habit> Notes"); data starts at row 2.
const readSheet = async () => {
  const sheets = await sheetsClient;
  const res = await sheets.spreadsheets.values.get({ spreadsheetId: SHEET_ID, range: `${SHEET_NAME}!A1:ZZ` });
  const [headerRow = [], ...rows] = (res.data.values ?? []) as string[][];
  const columns = findColumns(headerRow);
  Object.entries(columns.invalid).forEach(([habit, problems]) => console.warn(invalidSourceMessage(habit, problems!)));
  return { sheets, columns, rows };
};

const errorResponse = (err: unknown, fallback: string) => {
  const error = err instanceof SheetLayoutError ? err.message : fallback;
  return NextResponse.json({ error }, { status: 500 });
};

/**
 * GET /api/habit
 * Returns { allHabitCompletedDates: { [habitName]: { date, value, notes }[] }, invalidHabits }.
 * Habits whose columns can't be used come back empty and listed in invalidHabits with what's wrong.
 */
export async function GET() {
  try {
    const { columns, rows } = await readSheet();

    const allHabitCompletedDates = emptyHabitDates();
    for (const row of rows) {
      const date = row[columns.date.index];
      if (!date) continue;
      for (const habit of HABIT_NAMES) {
        const habitColumns = columns.habits[habit];
        if (!habitColumns) continue;
        const { value, done, notes } = habitColumns;
        if (row[done.index] === "1") {
          allHabitCompletedDates[habit].push({ date, value: row[value.index] ?? "", notes: row[notes.index] ?? "" });
        }
      }
    }

    const body: HabitsResponse = { allHabitCompletedDates, invalidHabits: columns.invalid };
    return NextResponse.json(body);
  } catch (err) {
    console.error("GET /api/habit error", err);
    return errorResponse(err, "Failed to load habit data");
  }
}

/**
 * POST /api/habit
 * Body: { habitName, date: YYYY-MM-DD, completed: boolean, value?: string, notes?: string }
 * - completed is the new habit state after toggling
 * - value is optional time spent (e.g. "y", "30 mins", "y - 30 mins")
 */
export async function POST(request: Request) {
  try {
    const { habitName, date, completed, value, notes } = await request.json() as {
      habitName: HabitName;
      date: string;
      completed: boolean;
      value?: string;
      notes?: string;
    };

    const { sheets, columns, rows } = await readSheet();

    const habitColumns = columns.habits[habitName];
    if (!habitColumns) {
      const error = HABIT_NAMES.includes(habitName)
        ? invalidSourceMessage(habitName, columns.invalid[habitName]!)
        : `Unknown habit "${habitName}". Reload the app to get the current habit list.`;
      return NextResponse.json({ error }, { status: 400 });
    }

    const rowIndex = rows.findIndex(row => row[columns.date.index] === date);
    if (rowIndex === -1) {
      const error = `No row for ${date} in '${SHEET_NAME}'. Add more date rows to the sheet.`;
      console.error(error);
      return NextResponse.json({ error }, { status: 400 });
    }
    const rowNumber = rowIndex + 2;

    const valueToWrite = completed ? (value ?? "y") : "";
    const notesToWrite = completed ? (notes ?? "") : "";
    const { value: valueCol, notes: notesCol } = habitColumns;

    await Promise.all([
      sheets.spreadsheets.values.update({
        spreadsheetId: SHEET_ID,
        range: `${SHEET_NAME}!${valueCol.letter}${rowNumber}`,
        valueInputOption: "RAW",
        requestBody: { values: [[valueToWrite]] }
      }),
      sheets.spreadsheets.values.update({
        spreadsheetId: SHEET_ID,
        range: `${SHEET_NAME}!${notesCol.letter}${rowNumber}`,
        valueInputOption: "RAW",
        requestBody: { values: [[notesToWrite]] }
      })
    ]);

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("POST /api/habit error", err);
    return errorResponse(err, "Failed to update habit data");
  }
}
