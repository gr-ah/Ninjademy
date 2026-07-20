import { render, screen } from "@testing-library/react";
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

  it("defaults every subject's belt select to White Belt", () => {
    render(<SingleAddStudentForm classId="class-1" />);
    expect(screen.getByLabelText("Math")).toHaveValue("0");
    expect(screen.getByLabelText("Reading")).toHaveValue("0");
    expect(screen.getByLabelText("Science")).toHaveValue("0");
    expect(screen.getByLabelText("Writing")).toHaveValue("0");
    expect(screen.getByLabelText("Coding")).toHaveValue("0");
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
    await userEvent.selectOptions(screen.getByLabelText("Math"), "1"); // Yellow Belt -> level 11
    await userEvent.selectOptions(screen.getByLabelText("Science"), "3"); // Green Belt -> level 31
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(mockCreateStudentAccount).toHaveBeenCalledWith("class-1", "Ava Chen", undefined, {
      math: 11,
      reading: 1,
      science: 31,
      writing: 1,
      coding: 1,
    });
  });

  it("resets the belt selects back to White Belt after a successful submit", async () => {
    render(<SingleAddStudentForm classId="class-1" />);
    await userEvent.type(screen.getByLabelText("Name"), "Ava Chen");
    await userEvent.selectOptions(screen.getByLabelText("Math"), "1");
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));
    await userEvent.click(await screen.findByRole("button", { name: "Add another student" }));
    expect(screen.getByLabelText("Math")).toHaveValue("0");
  });
});
