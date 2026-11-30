import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import Home from "./page";
import { fetchHabits, syncHabit } from "@/lib/api";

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
  Calendar: ({ completedDates, onDateClick }: { completedDates: Set<string>; onDateClick: (d: string) => void }) => (
    <button data-testid="day" onClick={() => onDateClick("2028-07-09")}>
      {completedDates.has("2028-07-09") ? "done" : "not done"}
    </button>
  ),
}));

const ERROR = "No row for 2028-07-09 in 'Daily Log (current)'. Add more date rows to the sheet.";
const day = () => screen.getByTestId("day");

const renderWithCompletedEntry = async () => {
  mockFetchHabits.mockResolvedValue({
    Software: [{ date: "2028-07-09", value: "y", notes: "old note" }], Music: [], Gym: [],
  });
  render(<Home />);
  await waitFor(() => expect(day()).toHaveTextContent(/^done$/));
};

const mockFetchHabits = fetchHabits as jest.Mock;
const mockSyncHabit = syncHabit as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  mockFetchHabits.mockResolvedValue({ Software: [], Music: [], Gym: [] });
  window.alert = jest.fn();
});

it("reverts the checkmark and alerts the server message when a save fails", async () => {
  mockSyncHabit.mockResolvedValue("No row for 2028-07-09 in 'Daily Log (current)'. Add more date rows to the sheet.");
  render(<Home />);
  await waitFor(() => expect(mockFetchHabits).toHaveBeenCalled());

  fireEvent.click(day());

  await waitFor(() => expect(window.alert).toHaveBeenCalledWith(
    "No row for 2028-07-09 in 'Daily Log (current)'. Add more date rows to the sheet."
  ));
  expect(day()).toHaveTextContent(/^not done$/);
});

it("keeps the checkmark and stays quiet when the save succeeds", async () => {
  mockSyncHabit.mockResolvedValue(null);
  render(<Home />);
  await waitFor(() => expect(mockFetchHabits).toHaveBeenCalled());

  fireEvent.click(day());

  await waitFor(() => expect(mockSyncHabit).toHaveBeenCalledWith("Software", "2028-07-09", true, "y"));
  expect(day()).toHaveTextContent(/^done$/);
  expect(window.alert).not.toHaveBeenCalled();
});

it("reverts an edited note and alerts when saving the edit fails", async () => {
  mockSyncHabit.mockResolvedValue(ERROR);
  await renderWithCompletedEntry();

  fireEvent.click(day());
  fireEvent.click(screen.getByText("save"));

  await waitFor(() => expect(window.alert).toHaveBeenCalledWith(ERROR));
  expect(mockSyncHabit).toHaveBeenCalledWith("Software", "2028-07-09", true, "y", "new note");
  fireEvent.click(day());
  expect(screen.getByTestId("sheet-notes")).toHaveTextContent(/^old note$/);
});

it("restores the checkmark and alerts when removing fails", async () => {
  mockSyncHabit.mockResolvedValue(ERROR);
  await renderWithCompletedEntry();

  fireEvent.click(day());
  fireEvent.click(screen.getByText("remove"));

  await waitFor(() => expect(window.alert).toHaveBeenCalledWith(ERROR));
  expect(mockSyncHabit).toHaveBeenCalledWith("Software", "2028-07-09", false);
  expect(day()).toHaveTextContent(/^done$/);
});
