import { sheetsClient } from "@/lib/sheets";
import { after, NextResponse } from "next/server";
import { HABIT_NAMES } from "@/lib/constants";
import { DATE_COL_INDEX, HABIT_CONFIG, parseCompletedDates, readSheetRows } from "@/lib/habitSheet";
import { syncNudgeEvent } from "@/lib/nudgeSync";

const SHEET_ID = process.env.GOOGLE_SHEETS_ID!;
const SHEET_NAME = process.env.GOOGLE_SHEETS_SHEET_NAME!;

/**
 * GET /api/habit
 * Returns { allHabitCompletedDates: { [habitName]: { date, value, notes }[] } }
 */
export async function GET() {
  try {
    const allHabitCompletedDates = parseCompletedDates(await readSheetRows());
    return NextResponse.json({ allHabitCompletedDates });
  } catch (err) {
    console.error("GET /api/habit error", err);
    return NextResponse.json(
      { error: "Failed to load habit data" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/habit
 * Body: { habitName: "Software" | "Music" | "Gym", date: YYYY-MM-DD, completed: boolean, value?: string, notes?: string }
 * - habitName is the name of the habit to update
 * - date is ISO format (e.g. "2025-11-29")
 * - completed is the new habit state after toggling
 * - value is optional time spent (e.g. "y", "30 mins", "y - 30 mins")
 * - notes is optional notes text
 */

export async function POST(request: Request) {
  try {
    const { habitName, date, completed, value, notes } = await request.json() as {
      habitName: (typeof HABIT_NAMES)[number];
      date: string;
      completed: boolean;
      value?: string;
      notes?: string;
    };

    const sheets = sheetsClient;
    const rows = await readSheetRows();
    const rowIndex = rows.findIndex(row => row[DATE_COL_INDEX] === date);
    if (rowIndex === -1){
      const error = `No row for ${date} in '${SHEET_NAME}'. Add more date rows to the sheet.`;
      console.error(error);
      return NextResponse.json(
        { error },
        { status: 400 }
      )
    }
    const rowNumber = rowIndex + 2;

    // Determine the value to write
    const valueToWrite = completed ? (value ?? "y") : "";
    const notesToWrite = completed ? (notes ?? "") : "";

    // Update Software Min (column C) and Notes (column O)
    const updateHabitMinRange = `${SHEET_NAME}!${HABIT_CONFIG[habitName].valueCol.letter}${rowNumber}`;
    const updateHabitNotesRange = `${SHEET_NAME}!${HABIT_CONFIG[habitName].notesCol.letter}${rowNumber}`;

    await Promise.all([
      sheets.spreadsheets.values.update({
        spreadsheetId: SHEET_ID,
        range: updateHabitMinRange,
        valueInputOption: "RAW",
        requestBody: {
          values: [[valueToWrite]]
        }
      }),
      sheets.spreadsheets.values.update({
        spreadsheetId: SHEET_ID,
        range: updateHabitNotesRange,
        valueInputOption: "RAW",
        requestBody: {
          values: [[notesToWrite]]
        }
      })
    ]);

    // Runs after the response is sent; a calendar failure must never fail the save.
    after(() => syncNudgeEvent().catch(err => console.error("Nudge calendar sync failed", err)));

    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error("POST /api/habit error", err);
    return NextResponse.json(
      { error: "Failed to update habit data" },
      { status: 500 }
    );
  }
}