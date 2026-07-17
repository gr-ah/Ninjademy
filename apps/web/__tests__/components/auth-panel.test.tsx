import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi, describe, it, expect, beforeEach } from "vitest";
import { AuthPanel } from "@/components/auth/auth-panel";

const mockSignInWithOtp = vi.fn().mockResolvedValue({ data: {}, error: null });
const mockSignInWithOAuth = vi.fn().mockResolvedValue({ data: {}, error: null });

vi.mock("@/lib/supabase-browser", () => ({
  createClient: () => ({
    auth: { signInWithOtp: mockSignInWithOtp, signInWithOAuth: mockSignInWithOAuth },
  }),
}));

describe("AuthPanel", () => {
  beforeEach(() => {
    mockSignInWithOtp.mockClear();
    mockSignInWithOAuth.mockClear();
  });

  it("renders Parent, Student, and Educator tabs with Parent selected by default", () => {
    render(<AuthPanel />);
    const tabs = screen.getAllByRole("tab");
    expect(tabs.map((t) => t.textContent)).toEqual(["Parent", "Student", "Educator"]);
    expect(screen.getByRole("tab", { name: "Parent" })).toHaveAttribute("aria-selected", "true");
  });

  it("shows the email/OAuth sign-in form on the Educator tab, same as Parent", async () => {
    render(<AuthPanel />);
    await userEvent.click(screen.getByRole("tab", { name: "Educator" }));
    expect(screen.getByRole("textbox")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Continue with Google" })).toBeInTheDocument();
  });

  it("routes the Educator tab's magic link to /educator", async () => {
    render(<AuthPanel />);
    await userEvent.click(screen.getByRole("tab", { name: "Educator" }));
    await userEvent.type(screen.getByRole("textbox"), "teacher@test.com");
    await userEvent.click(screen.getByRole("button", { name: /send link/i }));
    const call = mockSignInWithOtp.mock.calls[0]?.[0];
    const url = new URL(call.options.emailRedirectTo);
    expect(url.searchParams.get("next")).toBe("/educator");
  });

  it("routes the Educator tab's OAuth sign-in to /educator too", async () => {
    render(<AuthPanel />);
    await userEvent.click(screen.getByRole("tab", { name: "Educator" }));
    await userEvent.click(screen.getByRole("button", { name: "Continue with Google" }));
    const call = mockSignInWithOAuth.mock.calls[0]?.[0];
    const url = new URL(call.options.redirectTo);
    expect(url.searchParams.get("next")).toBe("/educator");
  });

  it("does not set a next param on the Parent tab (defaults to /dashboard)", async () => {
    render(<AuthPanel />);
    await userEvent.type(screen.getByRole("textbox"), "parent@test.com");
    await userEvent.click(screen.getByRole("button", { name: /send link/i }));
    const call = mockSignInWithOtp.mock.calls[0]?.[0];
    const url = new URL(call.options.emailRedirectTo);
    expect(url.searchParams.has("next")).toBe(false);
  });

  it("shows the student username/password form on the Student tab", async () => {
    render(<AuthPanel />);
    await userEvent.click(screen.getByRole("tab", { name: "Student" }));
    expect(screen.queryByPlaceholderText("you@example.com")).not.toBeInTheDocument();
  });
});
