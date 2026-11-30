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
