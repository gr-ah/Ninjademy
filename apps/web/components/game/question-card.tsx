"use client";

import type { ClientQuestion } from "@/lib/questions";
import { AnswerTile } from "@/components/kid/answer-tile";
export type { ClientQuestion } from "@/lib/questions";

interface QuestionCardProps {
  question: ClientQuestion;
  selectedAnswer: string | null;
  onSelect: (answer: string) => void;
  disabled: boolean;
  correctAnswer?: string | null;
}

export function QuestionCard({ question, selectedAnswer, onSelect, disabled, correctAnswer }: QuestionCardProps) {
  switch (question.type) {
    case "multiple-choice":
      return (
        <MultipleChoice
          options={question.options ?? []}
          selectedAnswer={selectedAnswer}
          correctAnswer={correctAnswer ?? null}
          onSelect={onSelect}
          disabled={disabled}
        />
      );
    case "true-false":
      return (
        <TrueFalse
          selectedAnswer={selectedAnswer}
          correctAnswer={correctAnswer ?? null}
          onSelect={onSelect}
          disabled={disabled}
        />
      );
    case "fill-in":
      return <FillIn value={selectedAnswer ?? ""} onSelect={onSelect} disabled={disabled} />;
    default:
      return null;
  }
}

function MultipleChoice({
  options,
  selectedAnswer,
  correctAnswer,
  onSelect,
  disabled,
}: {
  options: string[];
  selectedAnswer: string | null;
  correctAnswer: string | null;
  onSelect: (a: string) => void;
  disabled: boolean;
}) {
  return (
    <fieldset style={{ border: "none", padding: 0, margin: 0 }}>
      <legend className="sr-only">Select an answer</legend>
      <div role="radiogroup" aria-label="Answer options" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        {options.map((opt) => (
          <AnswerTile
            key={opt}
            type="button"
            role="radio"
            aria-checked={selectedAnswer === opt}
            disabled={disabled}
            onClick={() => onSelect(opt)}
            selected={selectedAnswer === opt && !correctAnswer}
            correct={!!correctAnswer && opt === correctAnswer}
          >
            {opt}
          </AnswerTile>
        ))}
      </div>
    </fieldset>
  );
}

function TrueFalse({
  selectedAnswer,
  correctAnswer,
  onSelect,
  disabled,
}: {
  selectedAnswer: string | null;
  correctAnswer: string | null;
  onSelect: (a: string) => void;
  disabled: boolean;
}) {
  return (
    <fieldset style={{ border: "none", padding: 0, margin: 0 }}>
      <legend className="sr-only">Select an answer</legend>
      <div role="radiogroup" aria-label="Answer options" style={{ display: "flex", gap: 10 }}>
        {(["true", "false"] as const).map((val) => (
          <AnswerTile
            key={val}
            type="button"
            role="radio"
            aria-checked={selectedAnswer === val}
            disabled={disabled}
            onClick={() => onSelect(val)}
            selected={selectedAnswer === val && !correctAnswer}
            correct={!!correctAnswer && val === correctAnswer}
            style={{ flex: 1, textTransform: "capitalize" }}
          >
            {val}
          </AnswerTile>
        ))}
      </div>
    </fieldset>
  );
}

function FillIn({ value, onSelect, disabled }: { value: string; onSelect: (a: string) => void; disabled: boolean }) {
  return (
    <input
      type="text"
      aria-label="Your answer"
      value={value}
      onChange={(e) => onSelect(e.target.value)}
      disabled={disabled}
      placeholder="Type your answer…"
      className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
      style={{
        width: "100%",
        padding: "14px 16px",
        minHeight: 56,
        fontFamily: "var(--font-kid)",
        fontSize: 15,
        fontWeight: 700,
        color: "var(--color-kid-text)",
        background: "var(--color-kid-surface-raised)",
        border: "1px solid var(--kid-border)",
        borderRadius: "var(--kid-radius-tile)",
      }}
    />
  );
}
