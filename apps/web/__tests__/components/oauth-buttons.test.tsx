import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi, describe, it, expect, beforeEach } from "vitest";
import { OAuthButtons } from "@/components/auth/oauth-buttons";

const mockSignInWithOAuth = vi.fn().mockResolvedValue({ data: {}, error: null });

vi.mock("@/lib/supabase-browser", () => ({
  createClient: () => ({
    auth: { signInWithOAuth: mockSignInWithOAuth },
  }),
}));

describe("OAuthButtons", () => {
  beforeEach(() => mockSignInWithOAuth.mockClear());

  it("renders Google and Apple buttons", () => {
    render(<OAuthButtons />);
    expect(screen.getByText("Continue with Google")).toBeInTheDocument();
    expect(screen.getByText("Continue with Apple")).toBeInTheDocument();
  });

  it("calls signInWithOAuth with google on Google button click", async () => {
    render(<OAuthButtons />);
    await userEvent.click(screen.getByText("Continue with Google"));
    expect(mockSignInWithOAuth).toHaveBeenCalledWith(
      expect.objectContaining({ provider: "google" })
    );
  });

  it("calls signInWithOAuth with apple on Apple button click", async () => {
    render(<OAuthButtons />);
    await userEvent.click(screen.getByText("Continue with Apple"));
    expect(mockSignInWithOAuth).toHaveBeenCalledWith(
      expect.objectContaining({ provider: "apple" })
    );
  });

  it("includes a redirectTo option", async () => {
    render(<OAuthButtons />);
    await userEvent.click(screen.getByText("Continue with Google"));
    expect(mockSignInWithOAuth).toHaveBeenCalledWith(
      expect.objectContaining({
        options: expect.objectContaining({ redirectTo: expect.stringContaining("/auth/callback") }),
      })
    );
  });
});
