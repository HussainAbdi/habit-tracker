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
    expect(mockGet).toHaveBeenCalledWith(expect.objectContaining({ range: "Daily Log (current)!A2:T" }));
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
