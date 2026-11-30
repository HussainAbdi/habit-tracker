import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import Home from "./page";
import { fetchHabits, syncHabit } from "@/lib/api";
import { HABIT_NAMES, emptyHabitDates } from "@/lib/constants";
import type { InvalidHabits } from "@/lib/types";

// Written against HABIT_NAMES so adding, removing or reordering habits doesn't require test changes.
// page.habitList.test.tsx runs the habit-list behaviour against a made-up list too.
jest.mock("@/lib/api", () => ({ fetchHabits: jest.fn(), syncHabit: jest.fn() }));
jest.mock("@/lib/utils", () => ({ triggerHaptic: jest.fn() }));
jest.mock("./components", () => ({
  HapticTrigger: () => null,
  EditHabitSheet: ({ isOpen, initialNotes, onSave, onRemove }: {
    isOpen: boolean; initialNotes: string; onSave: (v: string, n: string) => void; onRemove: () => void;
  }) => isOpen ? (
    <div>
      <span data-testid="sheet-notes">{initialNotes}</span>
      <button onClick={() => onSave("y", "new note")}>save</button>
      <button onClick={onRemove}>remove</button>
    </div>
  ) : null,
  Calendar: ({ completedDates, onDateClick, onNextHabit, onPrevHabit, disabled }: {
    completedDates: Set<string>; onDateClick: (d: string) => void; onNextHabit: () => void; onPrevHabit: () => void; disabled: boolean;
  }) => (
    <>
      <button data-testid="day" data-disabled={String(disabled)} onClick={() => onDateClick("2028-07-09")}>
        {completedDates.has("2028-07-09") ? "done" : "not done"}
      </button>
      <button data-testid="next-habit" onClick={onNextHabit} />
      <button data-testid="prev-habit" onClick={onPrevHabit} />
    </>
  ),
}));

const FIRST = HABIT_NAMES[0];
const ERROR = "No row for 2028-07-09 in 'Daily Log (current)'. Add more date rows to the sheet.";
const day = () => screen.getByTestId("day");
const title = () => screen.getByRole("banner").textContent?.trim();
const mockFetchHabits = fetchHabits as jest.Mock;
const mockSyncHabit = syncHabit as jest.Mock;

const respond = (invalidHabits: InvalidHabits = {}, allHabitCompletedDates = emptyHabitDates()) =>
  mockFetchHabits.mockResolvedValue({ allHabitCompletedDates, invalidHabits });
const notFound = (header: string) => `can't find header "${header}"`;

const renderLoaded = async () => {
  render(<Home />);
  await waitFor(() => expect(mockFetchHabits).toHaveBeenCalled());
};

const renderWithCompletedEntry = async () => {
  respond({}, { ...emptyHabitDates(), [FIRST]: [{ date: "2028-07-09", value: "y", notes: "old note" }] });
  render(<Home />);
  await waitFor(() => expect(day()).toHaveTextContent(/^done$/));
};

const cycle = (testId: "next-habit" | "prev-habit", times: number) =>
  Array.from({ length: times }, () => {
    fireEvent.click(screen.getByTestId(testId));
    return title();
  });

beforeEach(() => {
  jest.clearAllMocks();
  respond();
  window.alert = jest.fn();
  jest.spyOn(console, "warn").mockImplementation(() => {});
});

describe("saving", () => {
  it("reverts the checkmark and alerts the server message when a save fails", async () => {
    mockSyncHabit.mockResolvedValue(ERROR);
    await renderLoaded();

    fireEvent.click(day());

    await waitFor(() => expect(window.alert).toHaveBeenCalledWith(ERROR));
    expect(day()).toHaveTextContent(/^not done$/);
  });

  it("keeps the checkmark and stays quiet when the save succeeds", async () => {
    mockSyncHabit.mockResolvedValue(null);
    await renderLoaded();

    fireEvent.click(day());

    await waitFor(() => expect(mockSyncHabit).toHaveBeenCalledWith(FIRST, "2028-07-09", true, "y"));
    expect(day()).toHaveTextContent(/^done$/);
    expect(window.alert).not.toHaveBeenCalled();
  });

  it("reverts an edited note and alerts when saving the edit fails", async () => {
    mockSyncHabit.mockResolvedValue(ERROR);
    await renderWithCompletedEntry();

    fireEvent.click(day());
    fireEvent.click(screen.getByText("save"));

    await waitFor(() => expect(window.alert).toHaveBeenCalledWith(ERROR));
    expect(mockSyncHabit).toHaveBeenCalledWith(FIRST, "2028-07-09", true, "y", "new note");
    fireEvent.click(day());
    expect(screen.getByTestId("sheet-notes")).toHaveTextContent(/^old note$/);
  });

  it("restores the checkmark and alerts when removing fails", async () => {
    mockSyncHabit.mockResolvedValue(ERROR);
    await renderWithCompletedEntry();

    fireEvent.click(day());
    fireEvent.click(screen.getByText("remove"));

    await waitFor(() => expect(window.alert).toHaveBeenCalledWith(ERROR));
    expect(mockSyncHabit).toHaveBeenCalledWith(FIRST, "2028-07-09", false);
    expect(day()).toHaveTextContent(/^done$/);
  });
});

describe("habit list", () => {
  it("opens on the first habit and the arrows cycle through HABIT_NAMES in order", async () => {
    await renderLoaded();

    expect(title()).toBe(`${FIRST} Habit`);
    const forward = [...HABIT_NAMES.slice(1), FIRST].map(h => `${h} Habit`);
    expect(cycle("next-habit", HABIT_NAMES.length)).toEqual(forward);
    expect(cycle("prev-habit", HABIT_NAMES.length)).toEqual([...forward].reverse().slice(1).concat(`${FIRST} Habit`));
  });

  it("opens on the first working habit when the first habit's columns are missing", async () => {
    respond({ [FIRST]: [notFound(`${FIRST} Done`)] });
    await renderLoaded();

    await waitFor(() => expect(title()).toBe(`${HABIT_NAMES[1]} Habit`));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(day()).toHaveAttribute("data-disabled", "false");
  });

  it("keeps a habit with missing columns in the cycle, greyed out with a warning naming the headers", async () => {
    respond({ [FIRST]: [notFound(`${FIRST} Done`), notFound(`${FIRST} Notes`)] });
    await renderLoaded();
    await waitFor(() => expect(title()).toBe(`${HABIT_NAMES[1]} Habit`));

    expect(cycle("prev-habit", 1)).toEqual([`${FIRST} Habit`]);
    expect(screen.getByRole("alert")).toHaveTextContent(
      `${FIRST} has an invalid data source: can't find header "${FIRST} Done"; can't find header "${FIRST} Notes". Fix row 1 of the sheet to connect it.`
    );
    expect(day()).toHaveAttribute("data-disabled", "true");

    fireEvent.click(day());
    expect(mockSyncHabit).not.toHaveBeenCalled();
    expect(console.warn).toHaveBeenCalledWith(`${FIRST} has an invalid data source: can't find header "${FIRST} Done"; can't find header "${FIRST} Notes"`);

    cycle("next-habit", 1);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("still shows every habit, greyed out, when all of them are missing columns", async () => {
    respond(Object.fromEntries(HABIT_NAMES.map(h => [h, [notFound(`${h} Min`)]])));
    await renderLoaded();

    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent(`${FIRST} has an invalid data source`));
    expect(cycle("next-habit", HABIT_NAMES.length)).toEqual([...HABIT_NAMES.slice(1), FIRST].map(h => `${h} Habit`));
    fireEvent.click(day());
    expect(mockSyncHabit).not.toHaveBeenCalled();
  });
});
