import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi, describe, it, expect, beforeEach } from "vitest";
import { SubjectResetModal } from "@/components/kid/subject-reset-modal";

const { mockRefresh } = vi.hoisted(() => ({ mockRefresh: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: mockRefresh }),
}));

const fetchMock = vi.fn();
vi.stubGlobal("fetch", fetchMock);

function jsonResponse(body: unknown, ok = true) {
  return { ok, json: () => Promise.resolve(body) };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("SubjectResetModal", () => {
  it("lists only belts already reached", () => {
    // Level 25 → White (1-10), Yellow (11-20), Orange (21-30) reached; Green not yet.
    render(<SubjectResetModal subject="math" currentLevel={25} onClose={vi.fn()} />);
    expect(screen.getByText("White Belt")).toBeInTheDocument();
    expect(screen.getByText("Yellow Belt")).toBeInTheDocument();
    expect(screen.getByText("Orange Belt")).toBeInTheDocument();
    expect(screen.queryByText("Green Belt")).not.toBeInTheDocument();
  });

  it("shows a confirmation step naming the chosen belt", async () => {
    render(<SubjectResetModal subject="math" currentLevel={25} onClose={vi.fn()} />);
    await userEvent.click(screen.getByRole("button", { name: /Yellow Belt/ }));
    expect(screen.getByText("Are you sure?")).toBeInTheDocument();
    expect(screen.getByText(/Resetting to Yellow Belt/)).toBeInTheDocument();
  });

  it("Back returns to the belt list without resetting", async () => {
    render(<SubjectResetModal subject="math" currentLevel={25} onClose={vi.fn()} />);
    await userEvent.click(screen.getByRole("button", { name: /Yellow Belt/ }));
    await userEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.getByText("Reset progress")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("Cancel on the belt list calls onClose", async () => {
    const onClose = vi.fn();
    render(<SubjectResetModal subject="math" currentLevel={25} onClose={onClose} />);
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalled();
  });

  it("confirming Reset posts the belt's starting level and refreshes on success", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ data: { level: 11, xp: 0 }, error: null }));
    const onClose = vi.fn();
    render(<SubjectResetModal subject="math" currentLevel={25} onClose={onClose} />);
    await userEvent.click(screen.getByRole("button", { name: /Yellow Belt/ }));
    await userEvent.click(screen.getByRole("button", { name: "Reset" }));

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/subject-levels/math/reset",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ targetLevel: 11 }),
      })
    );
    expect(mockRefresh).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });

  it("shows an error message and stays open when the request fails", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ data: null, error: "boom" }, false));
    const onClose = vi.fn();
    render(<SubjectResetModal subject="math" currentLevel={25} onClose={onClose} />);
    await userEvent.click(screen.getByRole("button", { name: /Yellow Belt/ }));
    await userEvent.click(screen.getByRole("button", { name: "Reset" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("boom");
    expect(onClose).not.toHaveBeenCalled();
    expect(mockRefresh).not.toHaveBeenCalled();
  });
});
