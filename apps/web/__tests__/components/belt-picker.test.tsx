import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi } from "vitest";
import { BeltPickerGroup } from "@/components/belt-picker";
import { SUBJECTS } from "@/lib/subject-config";
import type { Subject } from "@ninjademy/types";

const DEFAULT_INDICES: Record<Subject, number> = {
  math: 0,
  reading: 0,
  science: 0,
  writing: 0,
  coding: 0,
};

describe("BeltPickerGroup", () => {
  it("renders a radiogroup per subject with White Belt checked by default", () => {
    render(<BeltPickerGroup beltIndices={DEFAULT_INDICES} onChange={vi.fn()} />);
    for (const label of ["Math", "Reading", "Science", "Writing", "Coding"]) {
      const group = screen.getByRole("radiogroup", { name: label });
      expect(within(group).getByRole("radio", { name: "White Belt" })).toHaveAttribute("aria-checked", "true");
    }
  });

  it("calls onChange with the clicked belt's index", async () => {
    const onChange = vi.fn();
    render(<BeltPickerGroup beltIndices={DEFAULT_INDICES} onChange={onChange} />);
    const mathGroup = screen.getByRole("radiogroup", { name: "Math" });
    await userEvent.click(within(mathGroup).getByRole("radio", { name: "Yellow Belt" }));
    expect(onChange).toHaveBeenCalledWith("math", 1);
  });

  it("does not change the selected value when only the caption mode toggles", async () => {
    const onChange = vi.fn();
    render(<BeltPickerGroup beltIndices={{ ...DEFAULT_INDICES, math: 3 }} onChange={onChange} />);
    await userEvent.click(screen.getByRole("button", { name: "Grades" }));
    expect(onChange).not.toHaveBeenCalled();
    const mathGroup = screen.getByRole("radiogroup", { name: "Math" });
    expect(within(mathGroup).getByRole("radio", { name: "Green Belt, Grade 3" })).toHaveAttribute("aria-checked", "true");
  });

  it("shows grade captions on all belts once toggled, suppressed for Coding", async () => {
    render(<BeltPickerGroup beltIndices={DEFAULT_INDICES} onChange={vi.fn()} />);
    await userEvent.click(screen.getByRole("button", { name: "Grades" }));

    const mathGroup = screen.getByRole("radiogroup", { name: "Math" });
    expect(within(mathGroup).getByText("Kindergarten")).toBeInTheDocument();

    const codingGroup = screen.getByRole("radiogroup", { name: "Coding" });
    expect(within(codingGroup).getByText("White Belt")).toBeInTheDocument();
    expect(within(codingGroup).queryByText("Kindergarten")).not.toBeInTheDocument();
  });

  it("switches back to belt-name captions when Belts is re-selected", async () => {
    render(<BeltPickerGroup beltIndices={DEFAULT_INDICES} onChange={vi.fn()} />);
    await userEvent.click(screen.getByRole("button", { name: "Grades" }));
    await userEvent.click(screen.getByRole("button", { name: "Belts" }));
    const mathGroup = screen.getByRole("radiogroup", { name: "Math" });
    expect(within(mathGroup).getByText("White Belt")).toBeInTheDocument();
  });

  it("moves the selection with arrow keys", async () => {
    const onChange = vi.fn();
    render(<BeltPickerGroup beltIndices={DEFAULT_INDICES} onChange={onChange} />);
    const mathGroup = screen.getByRole("radiogroup", { name: "Math" });
    const whiteBelt = within(mathGroup).getByRole("radio", { name: "White Belt" });
    whiteBelt.focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(onChange).toHaveBeenCalledWith("math", 1);
  });

  it("renders one radio per belt for every subject", () => {
    render(<BeltPickerGroup beltIndices={DEFAULT_INDICES} onChange={vi.fn()} />);
    for (const subject of SUBJECTS) {
      const group = screen.getByRole("radiogroup", { name: new RegExp(`^${subject}$`, "i") });
      expect(within(group).getAllByRole("radio")).toHaveLength(10);
    }
  });
});
