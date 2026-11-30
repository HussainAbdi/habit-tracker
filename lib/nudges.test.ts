import { getNudge, dateInZone } from "./nudges";

const TODAY = "2026-11-29";
const set = (...d: string[]) => new Set(d);

describe("getNudge", () => {
  it("returns null when done today", () => {
    expect(getNudge("Gym", set("2026-11-28", TODAY), TODAY)).toBeNull();
  });

  it("returns null for habits without nudges (Software)", () => {
    expect(getNudge("Software", set(), TODAY)).toBeNull();
  });

  it("encourages keeping a streak when yesterday was done", () => {
    expect(getNudge("Gym", set("2026-11-26", "2026-11-27", "2026-11-28"), TODAY)).toEqual({
      habit: "Gym", status: "streak", days: 3,
      message: "Gym: keep your 3-day streak going — Put on gym socks",
    });
  });

  it("counts a streak across a month boundary", () => {
    expect(getNudge("Music", set("2026-11-30", "2026-12-01"), "2026-12-02")).toMatchObject({ status: "streak", days: 2 });
  });

  it("warns when yesterday was missed (the sheet's 2-day ⚠️ state)", () => {
    expect(getNudge("Music", set("2026-11-27"), TODAY)).toEqual({
      habit: "Music", status: "warning", daysSinceLast: 2,
      message: "⚠️ Music 2-day warning — get back on track: Open Ableton",
    });
  });

  it("says how long it's been for longer gaps", () => {
    expect(getNudge("Gym", set("2026-11-20"), TODAY)?.message).toBe(
      "⚠️ Gym: 9 days since last Gym — get back on track: Put on gym socks"
    );
  });

  it("warns with no history at all", () => {
    expect(getNudge("Gym", set(), TODAY)).toMatchObject({ status: "warning", daysSinceLast: null });
  });

  it("ignores future dates when finding the last session", () => {
    expect(getNudge("Gym", set("2026-11-20", "2026-12-05"), TODAY)).toMatchObject({ daysSinceLast: 9 });
  });
});

describe("dateInZone", () => {
  it("uses the habit timezone, not UTC", () => {
    // 03:00 UTC on Nov 30 is still Nov 29 evening in Toronto
    expect(dateInZone(new Date("2026-11-30T03:00:00Z"), "America/Toronto")).toBe("2026-11-29");
  });
});
