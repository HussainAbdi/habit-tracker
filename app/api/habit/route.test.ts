/**
 * @jest-environment node
 */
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

// The live sheet's header row
const HEADERS = [
  "Date", "Day", "Software Min", "Music Min", "Gym Min", "Sleep Min",
  "Software Done", "Music Done", "Gym Done", "Sleep Done",
  "S Streak", "M Streak", "G Streak", "Sl Streak",
  "Two-0 S", "Two-0 M", "Two-0 G", "Two-0 Sl",
  "Software Notes", "Music Notes", "Gym Notes", "Sleep Notes", "",
];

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
});

describe("POST /api/habit for a date with no sheet row", () => {
  it("returns 400 with an actionable message and writes nothing", async () => {
    const res = await post({ habitName: "Software", date: "2028-07-09", completed: true, value: "y" });

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({
      error: "No row for 2028-07-09 in 'Daily Log (current)'. Add more date rows to the sheet.",
    });
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it("still writes when the row exists", async () => {
    const res = await post({ habitName: "Software", date: "2028-07-08", completed: true, value: "y" });

    expect(res.status).toBe(200);
    expect(mockUpdate).toHaveBeenCalledWith(expect.objectContaining({ range: "Daily Log (current)!C2" }));
  });
});

describe("read range has no row cap", () => {
  it.each([
    ["GET", () => GET()],
    ["POST", () => post({ habitName: "Software", date: "2028-07-08", completed: true })],
  ])("%s reads the header row and an open-ended range", async (_name, call) => {
    await call();
    expect(mockGet).toHaveBeenCalledWith(expect.objectContaining({ range: "Daily Log (current)!A1:ZZ" }));
  });

  it("POST finds a row past row 1000", async () => {
    const rows = Array.from({ length: 1200 }, (_, i) => rowFor(HEADERS, `row-${i}`));
    rows[1100] = rowFor(HEADERS, "2028-12-01");
    mockGet.mockResolvedValue(sheet(HEADERS, ...rows));

    const res = await post({ habitName: "Gym", date: "2028-12-01", completed: true, value: "y" });

    expect(res.status).toBe(200);
    expect(mockUpdate).toHaveBeenCalledWith(expect.objectContaining({ range: "Daily Log (current)!E1102" }));
  });
});

describe("columns are found by header", () => {
  const LIVE_LAYOUT = [
    { habit: "Software", min: "C", notes: "S" },
    { habit: "Music", min: "D", notes: "T" },
    { habit: "Gym", min: "E", notes: "U" },
    { habit: "Sleep", min: "F", notes: "V" },
  ] as const;

  it.each(LIVE_LAYOUT)("GET reads $habit from its Min, Done and Notes columns", async ({ habit }) => {
    mockGet.mockResolvedValue(sheet(HEADERS,
      rowFor(HEADERS, "2026-11-28", { [`${habit} Min`]: "y - 30 mins", [`${habit} Done`]: "1", [`${habit} Notes`]: `${habit} note` }),
      rowFor(HEADERS, "2026-11-29", { [`${habit} Min`]: "y", [`${habit} Done`]: "0" }),
    ));

    const body = await (await GET()).json();

    expect(body.allHabitCompletedDates[habit]).toEqual([{ date: "2026-11-28", value: "y - 30 mins", notes: `${habit} note` }]);
    const others = LIVE_LAYOUT.filter(l => l.habit !== habit).map(l => body.allHabitCompletedDates[l.habit]);
    expect(others).toEqual([[], [], []]);
  });

  it.each(LIVE_LAYOUT)("POST writes $habit to columns $min and $notes", async ({ habit, min, notes }) => {
    const res = await post({ habitName: habit, date: "2028-07-08", completed: true, value: "y", notes: "n" });

    expect(res.status).toBe(200);
    expect(mockUpdate).toHaveBeenCalledWith(expect.objectContaining({ range: `Daily Log (current)!${min}2`, requestBody: { values: [["y"]] } }));
    expect(mockUpdate).toHaveBeenCalledWith(expect.objectContaining({ range: `Daily Log (current)!${notes}2`, requestBody: { values: [["n"]] } }));
  });

  it("keeps working when columns are reordered, added, or moved past column Z", async () => {
    const shuffled = [
      "Gym Notes", "Date", "Extra", "Sleep Done", "Sleep Min", "Software Min", "Software Done", "Music Done",
      "Music Min", "Gym Done", "Gym Min", "Software Notes", "Music Notes",
      ...Array(13).fill("filler"), "Sleep Notes",
    ];
    mockGet.mockResolvedValue(sheet(shuffled,
      rowFor(shuffled, "2026-11-28", { "Sleep Min": "y", "Sleep Done": "1", "Sleep Notes": "11pm" }),
    ));

    const body = await (await GET()).json();
    expect(body.allHabitCompletedDates.Sleep).toEqual([{ date: "2026-11-28", value: "y", notes: "11pm" }]);

    await post({ habitName: "Sleep", date: "2026-11-28", completed: true, value: "y", notes: "10pm" });
    expect(mockUpdate).toHaveBeenCalledWith(expect.objectContaining({ range: "Daily Log (current)!E2" }));
    expect(mockUpdate).toHaveBeenCalledWith(expect.objectContaining({ range: "Daily Log (current)!AA2" }));
  });

  it("fails loudly, naming every missing header, and writes nothing", async () => {
    const withoutSleep = HEADERS.filter(h => !["Sleep Done", "Sleep Notes"].includes(h));
    mockGet.mockResolvedValue(sheet(withoutSleep, rowFor(withoutSleep, "2028-07-08")));
    const expected = { error: 'Sheet is missing column header(s): "Sleep Done", "Sleep Notes"' };

    const getRes = await GET();
    expect(getRes.status).toBe(500);
    expect(await getRes.json()).toEqual(expected);

    const postRes = await post({ habitName: "Gym", date: "2028-07-08", completed: true });
    expect(postRes.status).toBe(500);
    expect(await postRes.json()).toEqual(expected);
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it("GET returns an empty list for every habit when the sheet has only headers", async () => {
    mockGet.mockResolvedValue(sheet(HEADERS));
    const body = await (await GET()).json();
    expect(body.allHabitCompletedDates).toEqual({ Software: [], Music: [], Gym: [], Sleep: [] });
  });
});
