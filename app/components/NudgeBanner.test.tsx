import { render, screen } from "@testing-library/react";
import { NudgeBanner } from "./NudgeBanner";

const TODAY = "2026-11-29";

it("shows the warning and action item when yesterday was missed", () => {
  render(<NudgeBanner habit="Gym" completedDates={new Set(["2026-11-27"])} today={TODAY} />);
  expect(screen.getByRole("alert")).toHaveTextContent(
    "⚠️ Gym 2-day warning — get back on track: Put on gym socks"
  );
});

it.each([
  ["done today", "Gym" as const, ["2026-11-27", TODAY]],
  ["on a streak", "Music" as const, ["2026-11-28"]],
  ["Software (no nudges)", "Software" as const, []],
])("shows nothing when %s", (_label, habit, dates) => {
  const { container } = render(<NudgeBanner habit={habit} completedDates={new Set(dates)} today={TODAY} />);
  expect(container).toBeEmptyDOMElement();
});
