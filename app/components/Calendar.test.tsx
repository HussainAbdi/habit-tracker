import { render } from "@testing-library/react";
import { Calendar } from "./Calendar";

const checkmarkOn = (container: HTMLElement, date: string) =>
  container.querySelector(`[data-date="${date}"] [data-testid="checkmark"]`);

it("shows green checkmarks for streak days 1-2 and gold from day 3", () => {
  const completed = new Set(["2025-11-01", "2025-11-02", "2025-11-03", "2025-11-04", "2025-11-06"]);
  const { container } = render(<Calendar completedDates={completed} onDateClick={() => {}} />);

  expect(checkmarkOn(container, "2025-11-01")).toHaveClass("bg-green-600");
  expect(checkmarkOn(container, "2025-11-02")).toHaveClass("bg-green-600");
  expect(checkmarkOn(container, "2025-11-03")).toHaveClass("bg-amber-400");
  expect(checkmarkOn(container, "2025-11-04")).toHaveClass("bg-amber-400");
  expect(checkmarkOn(container, "2025-11-05")).toBeNull();
  expect(checkmarkOn(container, "2025-11-06")).toHaveClass("bg-green-600");
});
