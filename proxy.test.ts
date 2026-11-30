/**
 * @jest-environment node
 */
import { NextRequest } from "next/server";
import { proxy } from "./proxy";

const run = (path: string) => proxy(new NextRequest(`http://localhost${path}`));

it("lets the cron route through without the PIN cookie", () => {
  expect(run("/api/cron/nudges").headers.get("location")).toBeNull();
});

it("still requires the PIN cookie for the habit API", () => {
  expect(run("/api/habit").headers.get("location")).toBe("http://localhost/login");
});
