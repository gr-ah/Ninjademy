"use client";

import type { QuestionType } from "@kol/types";

export type ClientQuestion = {
  id: string;
  type: QuestionType;
  prompt: string;
  options: string[] | null;
};

interface QuestionCardProps {
  question: ClientQuestion;
  selectedAnswer: string | null;
  onSelect: (answer: string) => void;
  disabled: boolean;
}

export function QuestionCard({ question, selectedAnswer, onSelect, disabled }: QuestionCardProps) {
  switch (question.type) {
    case "multiple-choice":
      return (
        <MultipleChoice
          options={question.options ?? []}
          selectedAnswer={selectedAnswer}
          onSelect={onSelect}
          disabled={disabled}
        />
      );
    case "true-false":
      return (
        <TrueFalse selectedAnswer={selectedAnswer} onSelect={onSelect} disabled={disabled} />
      );
    case "fill-in":
      return (
        <FillIn value={selectedAnswer ?? ""} onSelect={onSelect} disabled={disabled} />
      );
    default:
      return null;
  }
}

function MultipleChoice({
  options,
  selectedAnswer,
  onSelect,
  disabled,
}: {
  options: string[];
  selectedAnswer: string | null;
  onSelect: (a: string) => void;
  disabled: boolean;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="sr-only">Select an answer</legend>
      {options.map((opt) => {
        const selected = selectedAnswer === opt;
        return (
          <button
            key={opt}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={disabled}
            onClick={() => onSelect(opt)}
            className={`w-full text-left px-4 py-3 rounded-md border text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50 disabled:cursor-not-allowed ${
              selected
                ? "border-brand-400 bg-neutral-950 text-brand-400"
                : "border-neutral-700 bg-neutral-900 text-neutral-100 hover:border-neutral-600"
            }`}
          >
            {opt}
          </button>
        );
      })}
    </fieldset>
  );
}

function TrueFalse({
  selectedAnswer,
  onSelect,
  disabled,
}: {
  selectedAnswer: string | null;
  onSelect: (a: string) => void;
  disabled: boolean;
}) {
  return (
    <fieldset className="flex gap-3">
      <legend className="sr-only">Select an answer</legend>
      {(["true", "false"] as const).map((val) => {
        const selected = selectedAnswer === val;
        return (
          <button
            key={val}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={disabled}
            onClick={() => onSelect(val)}
            className={`flex-1 py-3 rounded-md border text-sm font-medium capitalize transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50 disabled:cursor-not-allowed ${
              selected
                ? "border-brand-400 bg-neutral-950 text-brand-400"
                : "border-neutral-700 bg-neutral-900 text-neutral-100 hover:border-neutral-600"
            }`}
          >
            {val}
          </button>
        );
      })}
    </fieldset>
  );
}

function FillIn({
  value,
  onSelect,
  disabled,
}: {
  value: string;
  onSelect: (a: string) => void;
  disabled: boolean;
}) {
  return (
    <input
      type="text"
      aria-label="Your answer"
      value={value}
      onChange={(e) => onSelect(e.target.value)}
      disabled={disabled}
      placeholder="Type your answer…"
      className="w-full px-3 py-2.5 rounded-md bg-neutral-900 border border-neutral-700 text-sm text-neutral-100 placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-brand-400 disabled:opacity-50"
    />
  );
}
