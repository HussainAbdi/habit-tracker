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
    expect(mockGet).toHaveBeenCalledWith(expect.objectContaining({ range: "Daily Log (current)!A2:W" }));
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

describe("Sleep habit", () => {
  // Columns A..W: Sleep value is S (18), Sleep Done is T (19), Sleep Notes is W (22)
  const row = (date: string, cells: Record<number, string>) => {
    const r = Array(23).fill("");
    r[0] = date;
    Object.entries(cells).forEach(([i, v]) => { r[Number(i)] = v; });
    return r;
  };

  it("GET returns Sleep entries from columns S, T and W", async () => {
    mockGet.mockResolvedValue({ data: { values: [
      row("2026-11-28", { 18: "y", 19: "1", 22: "in bed by 11" }),
      row("2026-11-29", { 2: "y", 5: "1", 19: "0" }),
    ] } });

    const body = await (await GET()).json();

    expect(body.allHabitCompletedDates.Sleep).toEqual([{ date: "2026-11-28", value: "y", notes: "in bed by 11" }]);
    expect(body.allHabitCompletedDates.Software).toEqual([{ date: "2026-11-29", value: "y", notes: "" }]);
  });

  it("GET returns an empty list for every habit when the sheet is empty", async () => {
    mockGet.mockResolvedValue({ data: { values: [] } });
    const body = await (await GET()).json();
    expect(body.allHabitCompletedDates).toEqual({ Software: [], Music: [], Gym: [], Sleep: [] });
  });

  it("POST writes Sleep to column S and its notes to column W", async () => {
    const res = await post({ habitName: "Sleep", date: "2028-07-08", completed: true, value: "y", notes: "11pm" });

    expect(res.status).toBe(200);
    expect(mockUpdate).toHaveBeenCalledWith(expect.objectContaining({ range: "Daily Log (current)!S2", requestBody: { values: [["y"]] } }));
    expect(mockUpdate).toHaveBeenCalledWith(expect.objectContaining({ range: "Daily Log (current)!W2", requestBody: { values: [["11pm"]] } }));
  });
});
