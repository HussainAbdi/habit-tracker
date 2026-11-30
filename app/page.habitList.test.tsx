import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import Home from "./page";
import { fetchHabits, syncHabit } from "@/lib/api";

// Proves the page works for any habit list, not just the current one.
jest.mock("@/lib/constants", () => {
  const actual = jest.requireActual("@/lib/constants");
  return { ...actual, HABIT_NAMES: ["Reading", "Sleep", "Walk"], emptyHabitDates: () => ({ Reading: [], Sleep: [], Walk: [] }) };
});
jest.mock("@/lib/api", () => ({ fetchHabits: jest.fn(), syncHabit: jest.fn() }));
jest.mock("@/lib/utils", () => ({ triggerHaptic: jest.fn() }));
jest.mock("./components", () => ({
  HapticTrigger: () => null,
  EditHabitSheet: () => null,
  Calendar: ({ onDateClick, onNextHabit }: { onDateClick: (d: string) => void; onNextHabit: () => void }) => (
    <>
      <button data-testid="day" onClick={() => onDateClick("2026-12-01")} />
      <button data-testid="next-habit" onClick={onNextHabit} />
    </>
  ),
}));

const title = () => screen.getByRole("banner").textContent?.trim();
const next = () => { fireEvent.click(screen.getByTestId("next-habit")); return title(); };

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, "warn").mockImplementation(() => {});
  (syncHabit as jest.Mock).mockResolvedValue(null);
});

it("opens on the first configured habit, cycles the list, and saves to the selected habit", async () => {
  (fetchHabits as jest.Mock).mockResolvedValue({ allHabitCompletedDates: { Reading: [], Sleep: [], Walk: [] }, invalidHabits: {} });
  render(<Home />);
  await waitFor(() => expect(fetchHabits).toHaveBeenCalled());

  expect(title()).toBe("Reading Habit");
  expect([next(), next(), next()]).toEqual(["Sleep Habit", "Walk Habit", "Reading Habit"]);

  next();
  fireEvent.click(screen.getByTestId("day"));
  await waitFor(() => expect(syncHabit).toHaveBeenCalledWith("Sleep", "2026-12-01", true, "y"));
});

it("keeps a habit with missing columns in the cycle, with a warning", async () => {
  (fetchHabits as jest.Mock).mockResolvedValue({
    allHabitCompletedDates: { Reading: [], Sleep: [], Walk: [] },
    invalidHabits: { Sleep: ["can't find header \"Sleep Notes\""] },
  });
  render(<Home />);
  await waitFor(() => expect(fetchHabits).toHaveBeenCalled());

  expect(next()).toBe("Sleep Habit");
  expect(screen.getByRole("alert")).toHaveTextContent('Sleep has an invalid data source: can\'t find header "Sleep Notes". Fix row 1 of the sheet to connect it.');
  expect(next()).toBe("Walk Habit");
  expect(screen.queryByRole("alert")).toBeNull();
});
