import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi, describe, it, expect, beforeEach } from "vitest";
import { ClassControls } from "@/components/educator/class-controls";

const mockUpdateClass = vi.fn().mockResolvedValue({ error: null });
const mockDeleteClass = vi.fn().mockResolvedValue({ error: null });
const mockSetClassLeaderboardEnabled = vi.fn().mockResolvedValue({ error: null });

vi.mock("@/app/(app)/educator/actions", () => ({
  updateClass: (...args: unknown[]) => mockUpdateClass(...args),
  deleteClass: (...args: unknown[]) => mockDeleteClass(...args),
  setClassLeaderboardEnabled: (...args: unknown[]) => mockSetClassLeaderboardEnabled(...args),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

describe("ClassControls", () => {
  beforeEach(() => {
    mockUpdateClass.mockClear();
    mockDeleteClass.mockClear();
    mockSetClassLeaderboardEnabled.mockClear();
  });

  it("does not show floor/building inputs until Edit is clicked", () => {
    render(
      <ClassControls
        classId="class-1"
        currentName="Room 4"
        currentFloor={null}
        currentBuilding={null}
        currentGrade={null}
        currentDivision={null}
        currentLeaderboardEnabled={false}
      />
    );
    expect(screen.queryByLabelText("Floor")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Building")).not.toBeInTheDocument();
  });

  it("prefills name, floor, building, grade, and division when editing", async () => {
    render(
      <ClassControls
        classId="class-1"
        currentName="Room 4"
        currentFloor="2nd floor"
        currentBuilding="Main building"
        currentGrade="5th Grade"
        currentDivision="Section A"
        currentLeaderboardEnabled={false}
      />
    );
    await userEvent.click(screen.getByRole("button", { name: "Edit" }));
    expect(screen.getByLabelText("Class name")).toHaveValue("Room 4");
    expect(screen.getByLabelText("Floor")).toHaveValue("2nd floor");
    expect(screen.getByLabelText("Building")).toHaveValue("Main building");
    expect(screen.getByLabelText("Grade")).toHaveValue("5th Grade");
    expect(screen.getByLabelText("Division")).toHaveValue("Section A");
  });

  it("saves the edited floor, building, grade, and division", async () => {
    render(
      <ClassControls
        classId="class-1"
        currentName="Room 4"
        currentFloor={null}
        currentBuilding={null}
        currentGrade={null}
        currentDivision={null}
        currentLeaderboardEnabled={false}
      />
    );
    await userEvent.click(screen.getByRole("button", { name: "Edit" }));
    await userEvent.type(screen.getByLabelText("Building"), "Main building");
    await userEvent.type(screen.getByLabelText("Floor"), "2nd floor");
    await userEvent.type(screen.getByLabelText("Grade"), "5th Grade");
    await userEvent.type(screen.getByLabelText("Division"), "Section A");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(mockUpdateClass).toHaveBeenCalledWith(
      "class-1",
      "Room 4",
      "2nd floor",
      "Main building",
      "5th Grade",
      "Section A"
    );
  });

  it("shows an error and stays in edit mode when the save fails", async () => {
    mockUpdateClass.mockResolvedValueOnce({ error: "Floor must be 50 characters or fewer" });
    render(
      <ClassControls
        classId="class-1"
        currentName="Room 4"
        currentFloor={null}
        currentBuilding={null}
        currentGrade={null}
        currentDivision={null}
        currentLeaderboardEnabled={false}
      />
    );
    await userEvent.click(screen.getByRole("button", { name: "Edit" }));
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Floor must be 50 characters or fewer")).toBeInTheDocument();
    expect(screen.getByLabelText("Class name")).toBeInTheDocument();
  });

  it("cancel restores the original floor/building/grade/division values", async () => {
    render(
      <ClassControls
        classId="class-1"
        currentName="Room 4"
        currentFloor="2nd floor"
        currentBuilding="Main building"
        currentGrade="5th Grade"
        currentDivision="Section A"
        currentLeaderboardEnabled={false}
      />
    );
    await userEvent.click(screen.getByRole("button", { name: "Edit" }));
    await userEvent.clear(screen.getByLabelText("Building"));
    await userEvent.clear(screen.getByLabelText("Division"));
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await userEvent.click(screen.getByRole("button", { name: "Edit" }));
    expect(screen.getByLabelText("Building")).toHaveValue("Main building");
    expect(screen.getByLabelText("Division")).toHaveValue("Section A");
  });

  it("deletes the class after confirming", async () => {
    render(
      <ClassControls
        classId="class-1"
        currentName="Room 4"
        currentFloor={null}
        currentBuilding={null}
        currentGrade={null}
        currentDivision={null}
        currentLeaderboardEnabled={false}
      />
    );
    await userEvent.click(screen.getByRole("button", { name: "Delete class" }));
    await userEvent.click(screen.getByRole("button", { name: "Confirm" }));
    expect(mockDeleteClass).toHaveBeenCalledWith("class-1");
  });

  it("shows the current leaderboard state and toggles it off/on", async () => {
    render(
      <ClassControls
        classId="class-1"
        currentName="Room 4"
        currentFloor={null}
        currentBuilding={null}
        currentGrade={null}
        currentDivision={null}
        currentLeaderboardEnabled={false}
      />
    );
    expect(screen.getByRole("button", { name: "Leaderboard: Off" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Leaderboard: Off" }));
    expect(mockSetClassLeaderboardEnabled).toHaveBeenCalledWith("class-1", true);
    expect(await screen.findByRole("button", { name: "Leaderboard: On" })).toBeInTheDocument();
  });

  it("shows an error when toggling the leaderboard fails", async () => {
    mockSetClassLeaderboardEnabled.mockResolvedValueOnce({ error: "Not your class" });
    render(
      <ClassControls
        classId="class-1"
        currentName="Room 4"
        currentFloor={null}
        currentBuilding={null}
        currentGrade={null}
        currentDivision={null}
        currentLeaderboardEnabled={false}
      />
    );
    await userEvent.click(screen.getByRole("button", { name: "Leaderboard: Off" }));
    expect(await screen.findByText("Not your class")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Leaderboard: Off" })).toBeInTheDocument();
  });
});
