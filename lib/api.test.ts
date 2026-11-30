import { syncHabit } from "./api";

const mockFetch = jest.fn();
global.fetch = mockFetch;

beforeEach(() => mockFetch.mockReset());

describe("syncHabit", () => {
  it("returns null on success", async () => {
    mockFetch.mockResolvedValue({ ok: true });
    expect(await syncHabit("Software", "2028-07-08", true, "y")).toBeNull();
  });

  it("returns the server's error message on failure", async () => {
    mockFetch.mockResolvedValue({
      ok: false,
      status: 400,
      json: async () => ({ error: "No row for 2028-07-09 in 'Daily Log (current)'. Add more date rows to the sheet." }),
    });
    expect(await syncHabit("Software", "2028-07-09", true)).toBe(
      "No row for 2028-07-09 in 'Daily Log (current)'. Add more date rows to the sheet."
    );
  });

  it("falls back to the status code when the body has no error", async () => {
    mockFetch.mockResolvedValue({ ok: false, status: 502, json: async () => { throw new Error("not json"); } });
    expect(await syncHabit("Software", "2028-07-09", true)).toBe("Save failed (HTTP 502)");
  });

  it("reports network failures", async () => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    mockFetch.mockRejectedValue(new TypeError("Failed to fetch"));
    expect(await syncHabit("Software", "2028-07-09", true)).toBe("Save failed: couldn't reach the server");
  });
});

describe("fetchHabits", () => {
  it("fills in empty lists for habits the server didn't return and defaults invalidHabits", async () => {
    mockFetch.mockResolvedValue({ ok: true, json: async () => ({ allHabitCompletedDates: { Gym: [{ date: "2026-12-01", value: "y", notes: "" }] } }) });
    const { fetchHabits } = await import("./api");
    const { emptyHabitDates } = await import("./constants");

    expect(await fetchHabits()).toEqual({
      allHabitCompletedDates: { ...emptyHabitDates(), Gym: [{ date: "2026-12-01", value: "y", notes: "" }] },
      invalidHabits: {},
    });
  });

  it("passes invalidHabits through", async () => {
    mockFetch.mockResolvedValue({ ok: true, json: async () => ({ allHabitCompletedDates: {}, invalidHabits: { Gym: ["can't find header \"Gym Done\""] } }) });
    const { fetchHabits } = await import("./api");
    expect((await fetchHabits()).invalidHabits).toEqual({ Gym: ["can't find header \"Gym Done\""] });
  });

  it("returns empty data when the request fails", async () => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    mockFetch.mockResolvedValue({ ok: false, status: 500 });
    const { fetchHabits } = await import("./api");
    const { emptyHabitDates } = await import("./constants");
    expect(await fetchHabits()).toEqual({ allHabitCompletedDates: emptyHabitDates(), invalidHabits: {} });
  });
});
