/**
 * @jest-environment node
 */
import { HABIT_NAMES, emptyHabitDates } from "@/lib/constants";
import { columnLetter } from "@/lib/habitColumns";

// Written against HABIT_NAMES so adding, removing or reordering habits doesn't require test changes.
// route.habitList.test.ts runs the same API against a made-up habit list.
const mockGet = jest.fn();
const mockUpdate = jest.fn();

jest.mock("@/lib/sheets", () => ({
  sheetsClient: {
    spreadsheets: {
      values: {
        get: (...args: unknown[]) => mockGet(...args),
        update: (...args: unknown[]) => mockUpdate(...args),
      },
    },
  },
}));

// route.ts reads these at module load, so set them before importing it
process.env.GOOGLE_SHEETS_ID = "sheet-id";
process.env.GOOGLE_SHEETS_SHEET_NAME = "Daily Log (current)";

let GET: typeof import("./route").GET;
let POST: typeof import("./route").POST;

const post = (body: object) =>
  POST(new Request("http://localhost/api/habit", { method: "POST", body: JSON.stringify(body) }));

// Same shape as the live sheet: groups of Min, Done, streak/warning extras, Notes, then a free-text column
const HEADERS = [
  "Date", "Day",
  ...HABIT_NAMES.map(h => `${h} Min`),
  ...HABIT_NAMES.map(h => `${h} Done`),
  ...HABIT_NAMES.map(h => `${h} Streak`),
  ...HABIT_NAMES.map(h => `${h} Notes`),
  "",
];
const FIRST = HABIT_NAMES[0];
const LAST = HABIT_NAMES[HABIT_NAMES.length - 1];
const letterOf = (headers: string[], header: string) => columnLetter(headers.indexOf(header));

const rowFor = (headers: string[], date: string, cells: Record<string, string> = {}) =>
  headers.map((h, i) => (i === headers.indexOf("Date") ? date : cells[h] ?? ""));

const sheet = (headers: string[], ...rows: string[][]) => ({ data: { values: [headers, ...rows] } });

beforeAll(async () => {
  ({ GET, POST } = await import("./route"));
});

beforeEach(() => {
  jest.clearAllMocks();
  mockGet.mockResolvedValue(sheet(HEADERS, rowFor(HEADERS, "2028-07-08")));
  mockUpdate.mockResolvedValue({});
  jest.spyOn(console, "warn").mockImplementation(() => {});
  jest.spyOn(console, "error").mockImplementation(() => {});
});

describe("POST /api/habit for a date with no sheet row", () => {
  it("returns 400 with an actionable message and writes nothing", async () => {
    const res = await post({ habitName: FIRST, date: "2028-07-09", completed: true, value: "y" });

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({
      error: "No row for 2028-07-09 in 'Daily Log (current)'. Add more date rows to the sheet.",
    });
    expect(mockUpdate).not.toHaveBeenCalled();
  });
});

describe("read range has no row cap", () => {
  it.each([
    ["GET", () => GET()],
    ["POST", () => post({ habitName: FIRST, date: "2028-07-08", completed: true })],
  ])("%s reads the header row and an open-ended range", async (_name, call) => {
    await call();
    expect(mockGet).toHaveBeenCalledWith(expect.objectContaining({ range: "Daily Log (current)!A1:ZZ" }));
  });

  it("POST finds a row past row 1000", async () => {
    const rows = Array.from({ length: 1200 }, (_, i) => rowFor(HEADERS, `row-${i}`));
    rows[1100] = rowFor(HEADERS, "2028-12-01");
    mockGet.mockResolvedValue(sheet(HEADERS, ...rows));

    const res = await post({ habitName: LAST, date: "2028-12-01", completed: true, value: "y" });

    expect(res.status).toBe(200);
    expect(mockUpdate).toHaveBeenCalledWith(expect.objectContaining({ range: `Daily Log (current)!${letterOf(HEADERS, `${LAST} Min`)}1102` }));
  });
});

describe("columns are found by header", () => {
  it.each(HABIT_NAMES)("GET reads %s from its Min, Done and Notes columns only", async (habit) => {
    mockGet.mockResolvedValue(sheet(HEADERS,
      rowFor(HEADERS, "2026-11-28", { [`${habit} Min`]: "y - 30 mins", [`${habit} Done`]: "1", [`${habit} Notes`]: `${habit} note` }),
      rowFor(HEADERS, "2026-11-29", { [`${habit} Min`]: "y", [`${habit} Done`]: "0" }),
    ));

    const body = await (await GET()).json();

    expect(body.allHabitCompletedDates).toEqual({
      ...emptyHabitDates(),
      [habit]: [{ date: "2026-11-28", value: "y - 30 mins", notes: `${habit} note` }],
    });
    expect(body.invalidHabits).toEqual({});
  });

  it.each(HABIT_NAMES)("POST writes %s to its Min and Notes columns", async (habit) => {
    const res = await post({ habitName: habit, date: "2028-07-08", completed: true, value: "y", notes: "n" });

    expect(res.status).toBe(200);
    expect(mockUpdate).toHaveBeenCalledWith(expect.objectContaining({
      range: `Daily Log (current)!${letterOf(HEADERS, `${habit} Min`)}2`, requestBody: { values: [["y"]] },
    }));
    expect(mockUpdate).toHaveBeenCalledWith(expect.objectContaining({
      range: `Daily Log (current)!${letterOf(HEADERS, `${habit} Notes`)}2`, requestBody: { values: [["n"]] },
    }));
  });

  it("keeps working when columns are reordered, unknown columns are added, or columns sit past Z", async () => {
    const shuffled = [
      "Some Other Habit Min", "Date", "Extra",
      ...[...HABIT_NAMES].reverse().flatMap(h => [`${h} Done`, `${h} Min`]),
      ...HABIT_NAMES.slice(1).map(h => `${h} Notes`),
    ];
    while (shuffled.length < 27) shuffled.push("filler");
    shuffled.push(`${FIRST} Notes`); // column AB
    mockGet.mockResolvedValue(sheet(shuffled,
      rowFor(shuffled, "2026-11-28", { [`${FIRST} Min`]: "y", [`${FIRST} Done`]: "1", [`${FIRST} Notes`]: "late" }),
    ));

    const body = await (await GET()).json();
    expect(body.allHabitCompletedDates[FIRST]).toEqual([{ date: "2026-11-28", value: "y", notes: "late" }]);

    await post({ habitName: FIRST, date: "2026-11-28", completed: true, value: "y", notes: "early" });
    const notesLetter = letterOf(shuffled, `${FIRST} Notes`);
    expect(notesLetter.length).toBe(2);
    expect(mockUpdate).toHaveBeenCalledWith(expect.objectContaining({ range: `Daily Log (current)!${letterOf(shuffled, `${FIRST} Min`)}2` }));
    expect(mockUpdate).toHaveBeenCalledWith(expect.objectContaining({ range: `Daily Log (current)!${notesLetter}2` }));
  });

  it("GET returns an empty list for every habit when the sheet has only headers", async () => {
    mockGet.mockResolvedValue(sheet(HEADERS));
    const body = await (await GET()).json();
    expect(body).toEqual({ allHabitCompletedDates: emptyHabitDates(), invalidHabits: {} });
  });
});

describe("habits with unusable columns are marked invalid, not fatal", () => {
  const withoutFirstDoneAndNotes = HEADERS.filter(h => ![`${FIRST} Done`, `${FIRST} Notes`].includes(h));

  beforeEach(() => {
    mockGet.mockResolvedValue(sheet(withoutFirstDoneAndNotes,
      rowFor(withoutFirstDoneAndNotes, "2028-07-08", { [`${LAST} Done`]: "1", [`${LAST} Min`]: "y" }),
    ));
  });

  it("GET still returns the other habits and lists the invalid one with what's wrong", async () => {
    const res = await GET();
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.invalidHabits).toEqual({ [FIRST]: [`can't find header "${FIRST} Done"`, `can't find header "${FIRST} Notes"`] });
    expect(body.allHabitCompletedDates[FIRST]).toEqual([]);
    expect(body.allHabitCompletedDates[LAST]).toEqual([{ date: "2028-07-08", value: "y", notes: "" }]);
    expect(console.warn).toHaveBeenCalledWith(`${FIRST} has an invalid data source: can't find header "${FIRST} Done"; can't find header "${FIRST} Notes"`);
  });

  it("POST for the invalid habit returns 400 naming the problem and writes nothing", async () => {
    const res = await post({ habitName: FIRST, date: "2028-07-08", completed: true });

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: `${FIRST} has an invalid data source: can't find header "${FIRST} Done"; can't find header "${FIRST} Notes"` });
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it("POST for another habit still writes", async () => {
    const res = await post({ habitName: LAST, date: "2028-07-08", completed: true });
    expect(res.status).toBe(200);
    expect(mockUpdate).toHaveBeenCalledTimes(2);
  });

  it("POST for a habit the server doesn't know returns 400", async () => {
    const res = await post({ habitName: "Not A Habit", date: "2028-07-08", completed: true });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'Unknown habit "Not A Habit". Reload the app to get the current habit list.' });
  });

  it("a missing Date column is still fatal, with a clear message", async () => {
    const noDate = HEADERS.filter(h => h !== "Date");
    mockGet.mockResolvedValue(sheet(noDate));

    const res = await GET();
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: 'Sheet has an invalid layout: can\'t find header "Date"' });
  });

  it("a habit header used for two columns marks only that habit invalid, naming both columns", async () => {
    const duplicated = [...HEADERS, `${LAST} Done`];
    mockGet.mockResolvedValue(sheet(duplicated, rowFor(duplicated, "2028-07-08")));

    const body = await (await GET()).json();

    const columns = [HEADERS.indexOf(`${LAST} Done`), HEADERS.length].map(columnLetter).join(", ");
    expect(body.invalidHabits).toEqual({ [LAST]: [`header "${LAST} Done" is in more than one column (${columns})`] });
    expect(Object.keys(body.allHabitCompletedDates)).toEqual([...HABIT_NAMES]);
  });

  it("a duplicated Date header is fatal", async () => {
    const twoDates = [...HEADERS, "Date"];
    mockGet.mockResolvedValue(sheet(twoDates));

    const res = await GET();
    expect(res.status).toBe(500);
    expect((await res.json()).error).toMatch(/^Sheet has an invalid layout: header "Date" is in more than one column \(A, /);
  });

  it("headers are matched after trimming spaces", async () => {
    const padded = HEADERS.map(h => (h === `${FIRST} Notes` ? `  ${h} ` : h));
    mockGet.mockResolvedValue(sheet(padded, rowFor(padded, "2028-07-08")));
    expect((await (await GET()).json()).invalidHabits).toEqual({});
  });
});
