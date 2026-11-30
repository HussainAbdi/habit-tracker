/**
 * @jest-environment node
 */
// Proves the API works for any habit list: a new habit (Reading), a removed one (no Software/Music/Gym),
// and a sheet that still has columns for removed habits.
jest.mock("@/lib/constants", () => {
  const actual = jest.requireActual("@/lib/constants");
  const HABIT_NAMES = ["Reading", "Sleep"];
  return { ...actual, HABIT_NAMES, emptyHabitDates: () => ({ Reading: [], Sleep: [] }) };
});

const mockGet = jest.fn();
const mockUpdate = jest.fn();
jest.mock("@/lib/sheets", () => ({
  sheetsClient: { spreadsheets: { values: {
    get: (...args: unknown[]) => mockGet(...args),
    update: (...args: unknown[]) => mockUpdate(...args),
  } } },
}));

process.env.GOOGLE_SHEETS_ID = "sheet-id";
process.env.GOOGLE_SHEETS_SHEET_NAME = "Log";

let GET: typeof import("./route").GET;
let POST: typeof import("./route").POST;
const post = (body: object) =>
  POST(new Request("http://localhost/api/habit", { method: "POST", body: JSON.stringify(body) }));

//           A       B             C            D            E             F            G               H            I
const HEADERS = ["Date", "Gym Min", "Sleep Min", "Gym Done", "Reading Min", "Sleep Done", "Reading Done", "Sleep Notes", "Reading Notes"];

beforeAll(async () => {
  ({ GET, POST } = await import("./route"));
});

beforeEach(() => {
  jest.clearAllMocks();
  mockUpdate.mockResolvedValue({});
  mockGet.mockResolvedValue({ data: { values: [
    HEADERS,
    ["2026-12-01", "y", "y", "1", "", "1", "0", "", ""],
    ["2026-12-02", "", "", "0", "20 pages", "0", "1", "", "good book"],
  ] } });
});

it("GET returns exactly the configured habits and ignores columns for removed ones", async () => {
  const body = await (await GET()).json();

  expect(body).toEqual({
    allHabitCompletedDates: {
      Reading: [{ date: "2026-12-02", value: "20 pages", notes: "good book" }],
      Sleep: [{ date: "2026-12-01", value: "y", notes: "" }],
    },
    invalidHabits: {},
  });
});

it("POST writes a newly added habit to its own columns", async () => {
  const res = await post({ habitName: "Reading", date: "2026-12-01", completed: true, value: "10 pages", notes: "n" });

  expect(res.status).toBe(200);
  expect(mockUpdate).toHaveBeenCalledWith(expect.objectContaining({ range: "Log!E2", requestBody: { values: [["10 pages"]] } }));
  expect(mockUpdate).toHaveBeenCalledWith(expect.objectContaining({ range: "Log!I2", requestBody: { values: [["n"]] } }));
});

it("POST rejects a habit that was removed from the list, even though its columns remain", async () => {
  const res = await post({ habitName: "Gym", date: "2026-12-01", completed: true });

  expect(res.status).toBe(400);
  expect(mockUpdate).not.toHaveBeenCalled();
});

it("a habit added in code before its sheet columns exist is marked invalid, not fatal", async () => {
  jest.spyOn(console, "warn").mockImplementation(() => {});
  mockGet.mockResolvedValue({ data: { values: [HEADERS.filter(h => !h.startsWith("Reading"))] } });

  const res = await GET();
  const body = await res.json();

  expect(res.status).toBe(200);
  expect(body.invalidHabits).toEqual({ Reading: ['can\'t find header "Reading Min"', 'can\'t find header "Reading Done"', 'can\'t find header "Reading Notes"'] });
});
