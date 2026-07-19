import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi, describe, it, expect, beforeEach } from "vitest";
import { ClassControls } from "@/components/educator/class-controls";

const mockUpdateClass = vi.fn().mockResolvedValue({ error: null });
const mockDeleteClass = vi.fn().mockResolvedValue({ error: null });

vi.mock("@/app/(app)/educator/actions", () => ({
  updateClass: (...args: unknown[]) => mockUpdateClass(...args),
  deleteClass: (...args: unknown[]) => mockDeleteClass(...args),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

describe("ClassControls", () => {
  beforeEach(() => {
    mockUpdateClass.mockClear();
    mockDeleteClass.mockClear();
  });

  it("does not show floor/building inputs until Edit is clicked", () => {
    render(<ClassControls classId="class-1" currentName="Room 4" currentFloor={null} currentBuilding={null} />);
    expect(screen.queryByLabelText("Floor")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Building")).not.toBeInTheDocument();
  });

  it("prefills name, floor, and building when editing", async () => {
    render(
      <ClassControls
        classId="class-1"
        currentName="Room 4"
        currentFloor="2nd floor"
        currentBuilding="Main building"
      />
    );
    await userEvent.click(screen.getByRole("button", { name: "Edit" }));
    expect(screen.getByLabelText("Class name")).toHaveValue("Room 4");
    expect(screen.getByLabelText("Floor")).toHaveValue("2nd floor");
    expect(screen.getByLabelText("Building")).toHaveValue("Main building");
  });

  it("saves the edited floor and building", async () => {
    render(<ClassControls classId="class-1" currentName="Room 4" currentFloor={null} currentBuilding={null} />);
    await userEvent.click(screen.getByRole("button", { name: "Edit" }));
    await userEvent.type(screen.getByLabelText("Building"), "Main building");
    await userEvent.type(screen.getByLabelText("Floor"), "2nd floor");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(mockUpdateClass).toHaveBeenCalledWith("class-1", "Room 4", "2nd floor", "Main building");
  });

  it("shows an error and stays in edit mode when the save fails", async () => {
    mockUpdateClass.mockResolvedValueOnce({ error: "Floor must be 50 characters or fewer" });
    render(<ClassControls classId="class-1" currentName="Room 4" currentFloor={null} currentBuilding={null} />);
    await userEvent.click(screen.getByRole("button", { name: "Edit" }));
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Floor must be 50 characters or fewer")).toBeInTheDocument();
    expect(screen.getByLabelText("Class name")).toBeInTheDocument();
  });

  it("cancel restores the original floor/building values", async () => {
    render(
      <ClassControls
        classId="class-1"
        currentName="Room 4"
        currentFloor="2nd floor"
        currentBuilding="Main building"
      />
    );
    await userEvent.click(screen.getByRole("button", { name: "Edit" }));
    await userEvent.clear(screen.getByLabelText("Building"));
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await userEvent.click(screen.getByRole("button", { name: "Edit" }));
    expect(screen.getByLabelText("Building")).toHaveValue("Main building");
  });

  it("deletes the class after confirming", async () => {
    render(<ClassControls classId="class-1" currentName="Room 4" currentFloor={null} currentBuilding={null} />);
    await userEvent.click(screen.getByRole("button", { name: "Delete class" }));
    await userEvent.click(screen.getByRole("button", { name: "Confirm" }));
    expect(mockDeleteClass).toHaveBeenCalledWith("class-1");
  });
});
