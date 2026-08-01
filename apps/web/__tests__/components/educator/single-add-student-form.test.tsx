import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi, describe, it, expect, beforeEach } from "vitest";
import { SingleAddStudentForm } from "@/components/educator/single-add-student-form";

const mockCreateStudentAccount = vi.fn();

vi.mock("@/app/(app)/educator/actions", () => ({
  createStudentAccount: (...args: unknown[]) => mockCreateStudentAccount(...args),
}));

describe("SingleAddStudentForm", () => {
  beforeEach(() => {
    mockCreateStudentAccount.mockReset();
    mockCreateStudentAccount.mockResolvedValue({
      error: null,
      studentId: "student-1",
      username: "ava_chen",
      temporaryPassword: "temp-pass-123",
    });
  });

  it("defaults every subject's belt picker to White Belt", () => {
    render(<SingleAddStudentForm classId="class-1" />);
    for (const subject of ["Math", "Reading", "Science", "Writing", "Coding"]) {
      const group = screen.getByRole("radiogroup", { name: subject });
      expect(within(group).getByRole("radio", { name: "White Belt" })).toHaveAttribute("aria-checked", "true");
    }
  });

  it("submits White Belt (level 1) for every subject when nothing is changed", async () => {
    render(<SingleAddStudentForm classId="class-1" />);
    await userEvent.type(screen.getByLabelText("Name"), "Ava Chen");
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(mockCreateStudentAccount).toHaveBeenCalledWith("class-1", "Ava Chen", undefined, {
      math: 1,
      reading: 1,
      science: 1,
      writing: 1,
      coding: 1,
    });
  });

  it("converts a chosen belt to the right starting level and includes it in the payload", async () => {
    render(<SingleAddStudentForm classId="class-1" />);
    await userEvent.type(screen.getByLabelText("Name"), "Ava Chen");
    const mathGroup = screen.getByRole("radiogroup", { name: "Math" });
    const scienceGroup = screen.getByRole("radiogroup", { name: "Science" });
    await userEvent.click(within(mathGroup).getByRole("radio", { name: "Yellow Belt" })); // -> level 11
    await userEvent.click(within(scienceGroup).getByRole("radio", { name: "Green Belt" })); // -> level 31
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(mockCreateStudentAccount).toHaveBeenCalledWith("class-1", "Ava Chen", undefined, {
      math: 11,
      reading: 1,
      science: 31,
      writing: 1,
      coding: 1,
    });
  });

  it("resets the belt pickers back to White Belt after a successful submit", async () => {
    render(<SingleAddStudentForm classId="class-1" />);
    await userEvent.type(screen.getByLabelText("Name"), "Ava Chen");
    const mathGroup = screen.getByRole("radiogroup", { name: "Math" });
    await userEvent.click(within(mathGroup).getByRole("radio", { name: "Yellow Belt" }));
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));
    await userEvent.click(await screen.findByRole("button", { name: "Add another student" }));
    const resetMathGroup = screen.getByRole("radiogroup", { name: "Math" });
    expect(within(resetMathGroup).getByRole("radio", { name: "White Belt" })).toHaveAttribute("aria-checked", "true");
  });
});
