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

it("greys out and locks the date grid when disabled, but keeps the habit arrows working", () => {
  const onDateClick = jest.fn();
  const onNextHabit = jest.fn();
  const { container } = render(
    <Calendar completedDates={new Set()} onDateClick={onDateClick} onNextHabit={onNextHabit} disabled />
  );

  const grid = container.querySelector('[data-testid="calendar-grid"]');
  expect(grid).toHaveAttribute("aria-disabled", "true");
  expect(grid).toHaveClass("pointer-events-none", "opacity-30");

  (container.querySelector("#right-arrow") as HTMLElement).click();
  expect(onNextHabit).toHaveBeenCalled();
});

it("makes each full side column the habit arrow, labelled for screen readers", () => {
  const onPrevHabit = jest.fn();
  const onNextHabit = jest.fn();
  const { getByRole } = render(
    <Calendar completedDates={new Set()} onDateClick={() => {}} onPrevHabit={onPrevHabit} onNextHabit={onNextHabit} />
  );

  const prev = getByRole("button", { name: "Previous habit" });
  const next = getByRole("button", { name: "Next habit" });
  expect(prev).toHaveClass("w-1/15", "border-r");
  expect(next).toHaveClass("w-1/15", "border-l");

  prev.click();
  next.click();
  expect(onPrevHabit).toHaveBeenCalledTimes(1);
  expect(onNextHabit).toHaveBeenCalledTimes(1);
});
