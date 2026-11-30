/**
 * @jest-environment node
 */
const mockSync = jest.fn();
jest.mock("@/lib/nudgeSync", () => ({ syncNudgeEvent: () => mockSync() }));

import { GET } from "./route";

const call = (auth?: string) =>
  GET(new Request("http://localhost/api/cron/nudges", { headers: auth ? { authorization: auth } : {} }));

beforeEach(() => {
  jest.clearAllMocks();
  process.env.CRON_SECRET = "s3cret";
  mockSync.mockResolvedValue({ status: "created", date: "2026-11-29", nudges: [] });
});

it("rejects requests without the cron secret", async () => {
  expect((await call()).status).toBe(401);
  expect((await call("Bearer wrong")).status).toBe(401);
  expect(mockSync).not.toHaveBeenCalled();
});

it("rejects everything when CRON_SECRET isn't configured", async () => {
  delete process.env.CRON_SECRET;
  expect((await call("Bearer undefined")).status).toBe(401);
});

it("syncs the nudge event with the right secret", async () => {
  const res = await call("Bearer s3cret");
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ status: "created", date: "2026-11-29", nudges: [] });
});

it("returns 500 when the sync fails", async () => {
  jest.spyOn(console, "error").mockImplementation(() => {});
  mockSync.mockRejectedValue(new Error("boom"));
  expect((await call("Bearer s3cret")).status).toBe(500);
});
