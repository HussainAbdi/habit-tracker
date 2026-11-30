/**
 * @jest-environment node
 */
const mockRead = jest.fn();
const mockList = jest.fn();
const mockInsert = jest.fn();
const mockPatch = jest.fn();

jest.mock("./habitSheet", () => ({
  ...jest.requireActual("./habitSheet"),
  readSheetRows: () => mockRead(),
}));
jest.mock("./sheets", () => ({
  calendarClient: {
    events: {
      list: (...a: unknown[]) => mockList(...a),
      insert: (...a: unknown[]) => mockInsert(...a),
      patch: (...a: unknown[]) => mockPatch(...a),
    },
  },
}));

import { syncNudgeEvent } from "./nudgeSync";

// 20:00 UTC = 15:00 Toronto on 2026-11-29
const NOW = new Date("2026-11-29T20:00:00Z");
// row: [date, day, SwMin, MuMin, GymMin, SwDone, MuDone, GymDone]
const row = (date: string, music: 0 | 1, gym: 0 | 1) => [date, "", "", "", "", "0", String(music), String(gym)];

beforeEach(() => {
  jest.clearAllMocks();
  process.env.GOOGLE_CALENDAR_ID = "habits@group.calendar.google.com";
  mockList.mockResolvedValue({ data: { items: [] } });
  mockInsert.mockResolvedValue({});
  mockPatch.mockResolvedValue({});
});

it("does nothing when no calendar is configured", async () => {
  delete process.env.GOOGLE_CALENDAR_ID;
  expect(await syncNudgeEvent(NOW)).toEqual({ status: "disabled" });
  expect(mockRead).not.toHaveBeenCalled();
});

it("creates today's 6pm event with a warning and a streak nudge", async () => {
  // Gym done yesterday (streak 2); Music last done 2 days ago (2-day warning)
  mockRead.mockResolvedValue([row("2026-11-27", 1, 1), row("2026-11-28", 0, 1), row("2026-11-29", 0, 0)]);

  expect(await syncNudgeEvent(NOW)).toMatchObject({ status: "created", date: "2026-11-29" });

  expect(mockList).toHaveBeenCalledWith(expect.objectContaining({
    calendarId: "habits@group.calendar.google.com",
    privateExtendedProperty: ["habitTrackerNudgeDate=2026-11-29"],
  }));
  expect(mockInsert).toHaveBeenCalledWith({
    calendarId: "habits@group.calendar.google.com",
    requestBody: {
      summary: "Habits: ⚠️ Music, Gym",
      description: "⚠️ Music 2-day warning — get back on track: Open Ableton\nGym: keep your 2-day streak going — Put on gym socks",
      start: { dateTime: "2026-11-29T18:00:00", timeZone: "America/Toronto" },
      end: { dateTime: "2026-11-29T18:15:00", timeZone: "America/Toronto" },
      reminders: { useDefault: true },
      extendedProperties: { private: { habitTrackerNudgeDate: "2026-11-29" } },
    },
  });
});

it("updates the existing app event instead of creating a duplicate", async () => {
  mockRead.mockResolvedValue([row("2026-11-28", 0, 0)]);
  mockList.mockResolvedValue({ data: { items: [{ id: "evt1" }] } });

  expect(await syncNudgeEvent(NOW)).toMatchObject({ status: "updated" });
  expect(mockPatch).toHaveBeenCalledWith(expect.objectContaining({ eventId: "evt1" }));
  expect(mockInsert).not.toHaveBeenCalled();
});

it("marks the event all done once every nudge habit is done today", async () => {
  mockRead.mockResolvedValue([row("2026-11-29", 1, 1)]);
  mockList.mockResolvedValue({ data: { items: [{ id: "evt1" }] } });

  await syncNudgeEvent(NOW);
  expect(mockPatch).toHaveBeenCalledWith(expect.objectContaining({
    requestBody: expect.objectContaining({ summary: "Habits: all done ✓", description: "" }),
  }));
});

it("creates nothing when everything is already done and no event exists", async () => {
  mockRead.mockResolvedValue([row("2026-11-29", 1, 1)]);

  expect(await syncNudgeEvent(NOW)).toMatchObject({ status: "skipped" });
  expect(mockInsert).not.toHaveBeenCalled();
  expect(mockPatch).not.toHaveBeenCalled();
});

it("never nudges Software", async () => {
  mockRead.mockResolvedValue([["2026-11-28", "", "", "", "", "0", "0", "0"]]);
  const result = await syncNudgeEvent(NOW);
  expect(result.status !== "disabled" && result.nudges.map(n => n.habit)).toEqual(["Music", "Gym"]);
});
