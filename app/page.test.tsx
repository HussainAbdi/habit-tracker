import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import Home from "./page";
import { fetchHabits, syncHabit } from "@/lib/api";

jest.mock("@/lib/api", () => ({ fetchHabits: jest.fn(), syncHabit: jest.fn() }));
jest.mock("@/lib/utils", () => ({ triggerHaptic: jest.fn() }));
jest.mock("./components", () => ({
  HapticTrigger: () => null,
  EditHabitSheet: () => null,
  Calendar: ({ completedDates, onDateClick }: { completedDates: Set<string>; onDateClick: (d: string) => void }) => (
    <button onClick={() => onDateClick("2028-07-09")}>
      {completedDates.has("2028-07-09") ? "done" : "not done"}
    </button>
  ),
}));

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

  fireEvent.click(screen.getByRole("button"));

  await waitFor(() => expect(window.alert).toHaveBeenCalledWith(
    "No row for 2028-07-09 in 'Daily Log (current)'. Add more date rows to the sheet."
  ));
  expect(screen.getByRole("button")).toHaveTextContent(/^not done$/);
});

it("keeps the checkmark and stays quiet when the save succeeds", async () => {
  mockSyncHabit.mockResolvedValue(null);
  render(<Home />);
  await waitFor(() => expect(mockFetchHabits).toHaveBeenCalled());

  fireEvent.click(screen.getByRole("button"));

  await waitFor(() => expect(mockSyncHabit).toHaveBeenCalledWith("Software", "2028-07-09", true, "y"));
  expect(screen.getByRole("button")).toHaveTextContent(/^done$/);
  expect(window.alert).not.toHaveBeenCalled();
});
