import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi, describe, it, expect, beforeEach } from "vitest";
import React from "react";
import { SessionPlayer } from "@/components/game/session-player";
import { useSessionStore } from "@/lib/store/session-store";
import type { ClientQuestion } from "@/lib/questions";
import type { Subject } from "@ninjademy/types";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock("next/link", () => ({
  default: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}));

function makeQ(id: string, prompt: string): ClientQuestion {
  return { id, type: "multiple-choice", prompt, options: ["A", "B", "C"] };
}

const questions: ClientQuestion[] = [
  makeQ("q-1", "What is 2+2?"),
  makeQ("q-2", "What is 3+3?"),
  makeQ("q-3", "What is 4+4?"),
  makeQ("q-4", "What is 5+5?"),
  makeQ("q-5", "What is 6+6?"),
];

const defaultProps = {
  sessionId: "sess-1",
  subject: "math" as Subject,
  questions,
  initialXp: 100,
  initialLevel: 5,
  initialFirstAttemptsAnswered: 0,
  hintsDisabled: false,
};

function mockAnswerResponse(overrides: Partial<{
  correct: boolean;
  xpEarned: number;
  explanation: string | null;
  leveledUp: boolean;
  levelComplete: boolean;
  newXp: number;
  newLevel: number;
  firstAttemptsAnswered: number;
}> = {}) {
  return {
    json: () => Promise.resolve({
      data: {
        correct: true,
        xpEarned: 10,
        explanation: "Because math.",
        leveledUp: false,
        levelComplete: false,
        newXp: 110,
        newLevel: 5,
        firstAttemptsAnswered: 1,
        ...overrides,
      },
      error: null,
    }),
  };
}

function mockEndResponse() {
  return { json: () => Promise.resolve({ data: null, error: null }) };
}

beforeEach(() => {
  useSessionStore.getState().reset();
  vi.clearAllMocks();
  global.fetch = vi.fn();
});

describe("SessionPlayer", () => {
  it("renders the current question prompt", async () => {
    render(<SessionPlayer {...defaultProps} />);
    await screen.findByText("What is 2+2?");
  });

  it("shows the Get a Hint button by default", async () => {
    render(<SessionPlayer {...defaultProps} />);
    await screen.findByText("What is 2+2?");
    expect(screen.getByRole("button", { name: "Get a Hint" })).toBeInTheDocument();
  });

  it("hides the Get a Hint button when hints are disabled", async () => {
    render(<SessionPlayer {...defaultProps} hintsDisabled={true} />);
    await screen.findByText("What is 2+2?");
    expect(screen.queryByRole("button", { name: "Get a Hint" })).not.toBeInTheDocument();
  });

  it("shows feedback with XP after a correct answer", async () => {
    vi.mocked(global.fetch).mockResolvedValueOnce(mockAnswerResponse() as Response);
    render(<SessionPlayer {...defaultProps} />);

    await screen.findByText("What is 2+2?");
    await userEvent.click(screen.getByRole("radio", { name: "A" }));
    await userEvent.click(screen.getByRole("button", { name: "Submit" }));

    await screen.findByText("Correct!");
    expect(screen.getByText("+10 XP")).toBeInTheDocument();
    expect(screen.getByText("Because math.")).toBeInTheDocument();
  });

  it("shows incorrect feedback after a wrong answer", async () => {
    vi.mocked(global.fetch).mockResolvedValueOnce(
      mockAnswerResponse({ correct: false, xpEarned: 0 }) as Response
    );
    render(<SessionPlayer {...defaultProps} />);

    await screen.findByText("What is 2+2?");
    await userEvent.click(screen.getByRole("radio", { name: "A" }));
    await userEvent.click(screen.getByRole("button", { name: "Submit" }));

    await screen.findByText("Incorrect");
  });

  it("shows level-up notification with belt name when leveledUp is true", async () => {
    vi.mocked(global.fetch).mockResolvedValueOnce(
      mockAnswerResponse({ leveledUp: true, newLevel: 6, xpEarned: 35, levelComplete: false }) as Response
    );
    render(<SessionPlayer {...defaultProps} />);

    await screen.findByText("What is 2+2?");
    await userEvent.click(screen.getByRole("radio", { name: "A" }));
    await userEvent.click(screen.getByRole("button", { name: "Submit" }));

    // Within-belt level-up (level 5 → 6, both White Belt) shows LevelUpModal
    await screen.findByText(/Level up!/);
    const whiteBeltEls = screen.getAllByText(/White Belt/);
    expect(whiteBeltEls.length).toBeGreaterThan(0);
  });

  it("Next button advances to the next question", async () => {
    vi.mocked(global.fetch).mockResolvedValueOnce(mockAnswerResponse() as Response);
    render(<SessionPlayer {...defaultProps} />);

    await screen.findByText("What is 2+2?");
    await userEvent.click(screen.getByRole("radio", { name: "A" }));
    await userEvent.click(screen.getByRole("button", { name: "Submit" }));

    await screen.findByRole("button", { name: "Next" });
    await userEvent.click(screen.getByRole("button", { name: "Next" }));

    await screen.findByText("What is 3+3?");
  });

  it("wrong answer requeues the current question in the store", async () => {
    vi.mocked(global.fetch).mockResolvedValueOnce(
      mockAnswerResponse({ correct: false, xpEarned: 0 }) as Response
    );
    render(<SessionPlayer {...defaultProps} />);

    await screen.findByText("What is 2+2?");
    await userEvent.click(screen.getByRole("radio", { name: "A" }));
    await userEvent.click(screen.getByRole("button", { name: "Submit" }));

    await screen.findByText("Incorrect");

    // q-1 should now appear later in the queue (not at index 0)
    const { queue } = useSessionStore.getState();
    const firstQuestionIndex = queue.findIndex((q) => q.id === "q-1");
    expect(firstQuestionIndex).toBeGreaterThan(0);
  });

  it("shows error message when fetch fails", async () => {
    vi.mocked(global.fetch).mockRejectedValueOnce(new Error("Network error"));
    render(<SessionPlayer {...defaultProps} />);

    await screen.findByText("What is 2+2?");
    await userEvent.click(screen.getByRole("radio", { name: "A" }));
    await userEvent.click(screen.getByRole("button", { name: "Submit" }));

    await screen.findByText("Network error. Please try again.");
    // Still showing question phase, not feedback
    expect(screen.queryByText("Correct!")).not.toBeInTheDocument();
  });

  it("opening the scribble pad hides answer options and the Submit/Quit row", async () => {
    render(<SessionPlayer {...defaultProps} />);
    await screen.findByText("What is 2+2?");

    await userEvent.click(screen.getByRole("button", { name: /Scribble/ }));

    expect(screen.getByText("What is 2+2?")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Done" })).toBeInTheDocument();
    expect(screen.queryByRole("radio", { name: "A" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Submit" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Quit" })).not.toBeInTheDocument();
  });

  it("Done restores the answer options and Submit/Quit row", async () => {
    render(<SessionPlayer {...defaultProps} />);
    await screen.findByText("What is 2+2?");

    await userEvent.click(screen.getByRole("button", { name: /Scribble/ }));
    await userEvent.click(screen.getByRole("button", { name: "Done" }));

    expect(screen.getByRole("radio", { name: "A" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Submit" })).toBeInTheDocument();
  });

  it("the scribble toggle is available fresh on the next question", async () => {
    vi.mocked(global.fetch).mockResolvedValueOnce(mockAnswerResponse() as Response);
    render(<SessionPlayer {...defaultProps} />);
    await screen.findByText("What is 2+2?");

    await userEvent.click(screen.getByRole("radio", { name: "A" }));
    await userEvent.click(screen.getByRole("button", { name: "Submit" }));
    await screen.findByRole("button", { name: "Next" });
    await userEvent.click(screen.getByRole("button", { name: "Next" }));

    await screen.findByText("What is 3+3?");
    // Not left open from the previous question (Submit was hidden while it
    // was open, so there's no path to answering with it still open).
    expect(screen.queryByRole("button", { name: "Done" })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /Scribble/ }));
    expect(screen.getByRole("button", { name: "Done" })).toBeInTheDocument();
  });

  it("shows the power-up picker before a boss question, and Double XP is sent on submit", async () => {
    // initialFirstAttemptsAnswered=4 lands exactly on a boss boundary (the
    // 5th first attempt is next) — the picker should show immediately.
    vi.mocked(global.fetch).mockResolvedValueOnce(mockAnswerResponse() as Response);
    render(<SessionPlayer {...defaultProps} initialFirstAttemptsAnswered={4} />);

    await screen.findByText("Boss question!");
    await userEvent.click(screen.getByRole("button", { name: /Double XP/ }));

    await screen.findByText("What is 2+2?");
    await userEvent.click(screen.getByRole("radio", { name: "A" }));
    await userEvent.click(screen.getByRole("button", { name: "Submit" }));

    await screen.findByText("Correct!");
    const [, init] = vi.mocked(global.fetch).mock.calls[0]!;
    const sentBody = JSON.parse(init!.body as string);
    expect(sentBody.powerUp).toBe("double_xp");
  });

  it("does not show the power-up picker on a non-boss question", async () => {
    render(<SessionPlayer {...defaultProps} initialFirstAttemptsAnswered={0} />);
    await screen.findByText("What is 2+2?");
    expect(screen.queryByText("Boss question!")).not.toBeInTheDocument();
  });

  it("shows summary screen after answering the last question", async () => {
    const singleQuestion = [makeQ("q-only", "What is 1+1?")];
    vi.mocked(global.fetch)
      .mockResolvedValueOnce(mockAnswerResponse() as Response) // answer
      .mockResolvedValueOnce(mockEndResponse() as Response);   // end session

    render(<SessionPlayer {...defaultProps} questions={singleQuestion} />);

    await screen.findByText("What is 1+1?");
    await userEvent.click(screen.getByRole("radio", { name: "A" }));
    await userEvent.click(screen.getByRole("button", { name: "Submit" }));

    await screen.findByRole("button", { name: "See results" });
    await userEvent.click(screen.getByRole("button", { name: "See results" }));

    await waitFor(() => {
      expect(screen.getByText(/session complete/i)).toBeInTheDocument();
    });
  });
});
