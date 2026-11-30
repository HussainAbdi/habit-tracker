import { getCheckmarkClass, getStreakDays } from "./streaks";

describe("getStreakDays", () => {
  it("numbers each day within its run of consecutive days", () => {
    const days = getStreakDays(["2026-11-01", "2026-11-02", "2026-11-03", "2026-11-04", "2026-11-06", "2026-11-07"]);
    expect(Object.fromEntries(days)).toEqual({
      "2026-11-01": 1, "2026-11-02": 2, "2026-11-03": 3, "2026-11-04": 4,
      "2026-11-06": 1, "2026-11-07": 2,
    });
  });

  it("ignores input order and duplicates", () => {
    const days = getStreakDays(["2026-11-03", "2026-11-01", "2026-11-02", "2026-11-02"]);
    expect(days.get("2026-11-03")).toBe(3);
  });

  it("continues across month and year boundaries", () => {
    const days = getStreakDays(["2026-12-30", "2026-12-31", "2027-01-01"]);
    expect(days.get("2027-01-01")).toBe(3);
  });

  it("is not thrown off by daylight-saving changes", () => {
    const days = getStreakDays(["2026-03-07", "2026-03-08", "2026-03-09", "2026-10-31", "2026-11-01", "2026-11-02"]);
    expect(days.get("2026-03-09")).toBe(3);
    expect(days.get("2026-11-02")).toBe(3);
  });

  it("returns an empty map for no dates", () => {
    expect(getStreakDays([]).size).toBe(0);
  });
});

describe("getCheckmarkClass", () => {
  it("is green for streak days 1 and 2", () => {
    expect(getCheckmarkClass(1)).toBe("bg-green-600 text-white");
    expect(getCheckmarkClass(2)).toBe("bg-green-600 text-white");
  });

  it("is gold from streak day 3 onwards", () => {
    expect(getCheckmarkClass(3)).toBe("bg-amber-400 text-slate-950");
    expect(getCheckmarkClass(100)).toBe("bg-amber-400 text-slate-950");
  });
});
