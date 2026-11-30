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

// route.ts reads these at module load, so set them before requiring it
process.env.GOOGLE_SHEETS_ID = "sheet-id";
process.env.GOOGLE_SHEETS_SHEET_NAME = "Daily Log (current)";

let GET: typeof import("./route").GET;
let POST: typeof import("./route").POST;

const post = (body: object) =>
  POST(new Request("http://localhost/api/habit", { method: "POST", body: JSON.stringify(body) }));

beforeAll(async () => {
  ({ GET, POST } = await import("./route"));
});

beforeEach(() => {
  jest.clearAllMocks();
  mockGet.mockResolvedValue({ data: { values: [["2028-07-08", "Sat", "y", "", "", "1", "0", "0"]] } });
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
  ])("%s reads an open-ended range", async (_name, call) => {
    await call();
    expect(mockGet).toHaveBeenCalledWith(expect.objectContaining({ range: "Daily Log (current)!A2:V" }));
  });

  it("POST finds a row past row 1000", async () => {
    const rows = Array.from({ length: 1200 }, (_, i) => [`row-${i}`]);
    rows[1100] = ["2028-12-01", "Fri"];
    mockGet.mockResolvedValue({ data: { values: rows } });

    const res = await post({ habitName: "Gym", date: "2028-12-01", completed: true, value: "y" });

    expect(res.status).toBe(200);
    expect(mockUpdate).toHaveBeenCalledWith(expect.objectContaining({ range: "Daily Log (current)!E1102" }));
  });
});

describe("sheet column layout", () => {
  // Each group has one column per habit: Min C-F, Done G-J, Notes S-V (Streak K-N and Two-0 O-R aren't read)
  const LAYOUT = [
    { habit: "Software", value: ["C", 2], done: 6, notes: ["S", 18] },
    { habit: "Music", value: ["D", 3], done: 7, notes: ["T", 19] },
    { habit: "Gym", value: ["E", 4], done: 8, notes: ["U", 20] },
    { habit: "Sleep", value: ["F", 5], done: 9, notes: ["V", 21] },
  ] as const;

  const row = (date: string, cells: Record<number, string>) => {
    const r = Array(23).fill("");
    r[0] = date;
    Object.entries(cells).forEach(([i, v]) => { r[Number(i)] = v; });
    return r;
  };

  it.each(LAYOUT)("GET reads $habit from its Min, Done and Notes columns", async ({ habit, value, done, notes }) => {
    mockGet.mockResolvedValue({ data: { values: [
      row("2026-11-28", { [value[1]]: "y - 30 mins", [done]: "1", [notes[1]]: `${habit} note` }),
      row("2026-11-29", { [value[1]]: "y", [done]: "0" }),
    ] } });

    const body = await (await GET()).json();

    expect(body.allHabitCompletedDates[habit]).toEqual([{ date: "2026-11-28", value: "y - 30 mins", notes: `${habit} note` }]);
    const others = LAYOUT.filter(l => l.habit !== habit).map(l => body.allHabitCompletedDates[l.habit]);
    expect(others).toEqual([[], [], []]);
  });

  it.each(LAYOUT)("POST writes $habit to its Min and Notes columns", async ({ habit, value, notes }) => {
    const res = await post({ habitName: habit, date: "2028-07-08", completed: true, value: "y", notes: "n" });

    expect(res.status).toBe(200);
    expect(mockUpdate).toHaveBeenCalledWith(expect.objectContaining({ range: `Daily Log (current)!${value[0]}2`, requestBody: { values: [["y"]] } }));
    expect(mockUpdate).toHaveBeenCalledWith(expect.objectContaining({ range: `Daily Log (current)!${notes[0]}2`, requestBody: { values: [["n"]] } }));
  });

  it("GET returns an empty list for every habit when the sheet is empty", async () => {
    mockGet.mockResolvedValue({ data: { values: [] } });
    const body = await (await GET()).json();
    expect(body.allHabitCompletedDates).toEqual({ Software: [], Music: [], Gym: [], Sleep: [] });
  });
});
