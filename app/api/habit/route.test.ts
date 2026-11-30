/**
 * @jest-environment node
 */
const mockGet = jest.fn();
const mockUpdate = jest.fn();
const mockSyncNudgeEvent = jest.fn();
const afterCallbacks: (() => unknown)[] = [];

jest.mock("next/server", () => ({
  ...jest.requireActual("next/server"),
  after: (fn: () => unknown) => afterCallbacks.push(fn),
}));
jest.mock("@/lib/nudgeSync", () => ({ syncNudgeEvent: () => mockSyncNudgeEvent() }));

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
  mockSyncNudgeEvent.mockResolvedValue({ status: "updated" });
  afterCallbacks.length = 0;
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

describe("GET /api/habit", () => {
  it("returns completed dates per habit from the Done columns", async () => {
    mockGet.mockResolvedValue({ data: { values: [
      ["2028-07-07", "Fri", "y", "", "y", "1", "0", "1", "", "", "", "", "", "", "sw note", "", "gym note"],
      ["2028-07-08", "Sat", "", "", "", "0", "0", "0"],
      [],
    ] } });

    expect(await (await GET()).json()).toEqual({ allHabitCompletedDates: {
      Software: [{ date: "2028-07-07", value: "y", notes: "sw note" }],
      Music: [],
      Gym: [{ date: "2028-07-07", value: "y", notes: "gym note" }],
    } });
  });
});

describe("calendar nudge sync after a save", () => {
  it("is scheduled after a successful save", async () => {
    const res = await post({ habitName: "Gym", date: "2028-07-08", completed: true, value: "y" });
    expect(res.status).toBe(200);
    expect(afterCallbacks).toHaveLength(1);

    await afterCallbacks[0]();
    expect(mockSyncNudgeEvent).toHaveBeenCalledTimes(1);
  });

  it("is not scheduled when the save fails", async () => {
    await post({ habitName: "Gym", date: "2028-07-09", completed: true });
    expect(afterCallbacks).toHaveLength(0);
  });

  it("swallows calendar errors so they never affect the save", async () => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    mockSyncNudgeEvent.mockRejectedValue(new Error("Calendar API disabled"));

    const res = await post({ habitName: "Gym", date: "2028-07-08", completed: true });
    expect(res.status).toBe(200);
    await expect(afterCallbacks[0]()).resolves.toBeUndefined();
    expect(console.error).toHaveBeenCalledWith("Nudge calendar sync failed", expect.any(Error));
  });
});
