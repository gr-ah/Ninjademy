import { render, screen } from "@testing-library/react";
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
  it("renders a dropdown per subject defaulting to White Belt", () => {
    render(<BeltPickerGroup beltIndices={DEFAULT_INDICES} onChange={vi.fn()} />);
    for (const label of ["Math", "Reading", "Science", "Writing", "Coding"]) {
      const select = screen.getByLabelText(label) as HTMLSelectElement;
      expect(select.value).toBe("0");
    }
  });

  it("combines belt name and grade for non-coding subjects", () => {
    render(<BeltPickerGroup beltIndices={DEFAULT_INDICES} onChange={vi.fn()} />);
    const mathSelect = screen.getByLabelText("Math") as HTMLSelectElement;
    expect(mathSelect.options[0]!.textContent).toBe("White Belt · Kindergarten");
    expect(mathSelect.options[1]!.textContent).toBe("Yellow Belt · Grade 1");
  });

  it("shows belt-only options for Coding", () => {
    render(<BeltPickerGroup beltIndices={DEFAULT_INDICES} onChange={vi.fn()} />);
    const codingSelect = screen.getByLabelText("Coding") as HTMLSelectElement;
    expect(codingSelect.options[0]!.textContent).toBe("White Belt");
    expect(codingSelect.options[1]!.textContent).toBe("Yellow Belt");
  });

  it("calls onChange with the selected belt's index", async () => {
    const onChange = vi.fn();
    render(<BeltPickerGroup beltIndices={DEFAULT_INDICES} onChange={onChange} />);
    await userEvent.selectOptions(screen.getByLabelText("Math"), "1");
    expect(onChange).toHaveBeenCalledWith("math", 1);
  });

  it("renders one option per belt for every subject", () => {
    render(<BeltPickerGroup beltIndices={DEFAULT_INDICES} onChange={vi.fn()} />);
    for (const subject of SUBJECTS) {
      const select = screen.getByLabelText(new RegExp(`^${subject}$`, "i")) as HTMLSelectElement;
      expect(select.options).toHaveLength(10);
    }
  });

  it("disables every dropdown when disabled", () => {
    render(<BeltPickerGroup beltIndices={DEFAULT_INDICES} onChange={vi.fn()} disabled />);
    for (const subject of SUBJECTS) {
      expect(screen.getByLabelText(new RegExp(`^${subject}$`, "i"))).toBeDisabled();
    }
  });
});
