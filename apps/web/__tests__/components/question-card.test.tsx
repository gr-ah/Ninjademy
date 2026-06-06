import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi, describe, it, expect } from "vitest";
import React from "react";
import { QuestionCard, type ClientQuestion } from "@/components/game/question-card";

// Stateful wrapper for controlled fill-in tests
function FillInWrapper({ onSelect }: { onSelect: (a: string) => void }) {
  const [val, setVal] = React.useState("");
  return (
    <QuestionCard
      question={{ id: "q3", type: "fill-in", prompt: "…", options: null }}
      selectedAnswer={val}
      onSelect={(v) => { setVal(v); onSelect(v); }}
      disabled={false}
    />
  );
}

const mcQuestion: ClientQuestion = {
  id: "q1",
  type: "multiple-choice",
  prompt: "What is 2 + 2?",
  options: ["3", "4", "5", "6"],
};

const tfQuestion: ClientQuestion = {
  id: "q2",
  type: "true-false",
  prompt: "The sky is blue.",
  options: null,
};

const fillQuestion: ClientQuestion = {
  id: "q3",
  type: "fill-in",
  prompt: "A _____ is a step-by-step set of instructions.",
  options: null,
};

describe("QuestionCard — multiple-choice", () => {
  it("renders all options", () => {
    render(<QuestionCard question={mcQuestion} selectedAnswer={null} onSelect={vi.fn()} disabled={false} />);
    for (const opt of mcQuestion.options!) {
      expect(screen.getByText(opt)).toBeInTheDocument();
    }
  });

  it("calls onSelect with the clicked option", async () => {
    const onSelect = vi.fn();
    render(<QuestionCard question={mcQuestion} selectedAnswer={null} onSelect={onSelect} disabled={false} />);
    await userEvent.click(screen.getByText("4"));
    expect(onSelect).toHaveBeenCalledWith("4");
  });

  it("marks selected option as aria-checked", () => {
    render(<QuestionCard question={mcQuestion} selectedAnswer="4" onSelect={vi.fn()} disabled={false} />);
    expect(screen.getByRole("radio", { name: "4" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("radio", { name: "3" })).toHaveAttribute("aria-checked", "false");
  });

  it("disables all options when disabled=true", () => {
    render(<QuestionCard question={mcQuestion} selectedAnswer={null} onSelect={vi.fn()} disabled={true} />);
    for (const btn of screen.getAllByRole("radio")) {
      expect(btn).toBeDisabled();
    }
  });
});

describe("QuestionCard — true-false", () => {
  it("renders True and False buttons", () => {
    render(<QuestionCard question={tfQuestion} selectedAnswer={null} onSelect={vi.fn()} disabled={false} />);
    expect(screen.getByRole("radio", { name: /true/i })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /false/i })).toBeInTheDocument();
  });

  it("calls onSelect with 'true' when True is clicked", async () => {
    const onSelect = vi.fn();
    render(<QuestionCard question={tfQuestion} selectedAnswer={null} onSelect={onSelect} disabled={false} />);
    await userEvent.click(screen.getByRole("radio", { name: /true/i }));
    expect(onSelect).toHaveBeenCalledWith("true");
  });

  it("disables buttons when disabled=true", () => {
    render(<QuestionCard question={tfQuestion} selectedAnswer={null} onSelect={vi.fn()} disabled={true} />);
    for (const btn of screen.getAllByRole("radio")) {
      expect(btn).toBeDisabled();
    }
  });
});

describe("QuestionCard — fill-in", () => {
  it("renders a text input", () => {
    render(<QuestionCard question={fillQuestion} selectedAnswer={null} onSelect={vi.fn()} disabled={false} />);
    expect(screen.getByRole("textbox")).toBeInTheDocument();
  });

  it("calls onSelect with typed value", async () => {
    const onSelect = vi.fn();
    render(<FillInWrapper onSelect={onSelect} />);
    await userEvent.type(screen.getByRole("textbox"), "algorithm");
    expect(screen.getByRole("textbox")).toHaveValue("algorithm");
    expect(onSelect).toHaveBeenLastCalledWith("algorithm");
  });

  it("disables input when disabled=true", () => {
    render(<QuestionCard question={fillQuestion} selectedAnswer={null} onSelect={vi.fn()} disabled={true} />);
    expect(screen.getByRole("textbox")).toBeDisabled();
  });
});
