import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi, describe, it, expect, beforeEach } from "vitest";
import { EmailSignIn } from "@/components/auth/email-sign-in";

const mockSignInWithOtp = vi.fn().mockResolvedValue({ data: {}, error: null });

vi.mock("@/lib/supabase-browser", () => ({
  createClient: () => ({
    auth: { signInWithOtp: mockSignInWithOtp },
  }),
}));

describe("EmailSignIn", () => {
  beforeEach(() => mockSignInWithOtp.mockClear());

  it("renders the email input and submit button", () => {
    render(<EmailSignIn />);
    expect(screen.getByRole("textbox")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /send link/i })).toBeInTheDocument();
  });

  it("calls signInWithOtp with the entered email on submit", async () => {
    render(<EmailSignIn />);
    await userEvent.type(screen.getByRole("textbox"), "user@test.com");
    await userEvent.click(screen.getByRole("button", { name: /send link/i }));
    expect(mockSignInWithOtp).toHaveBeenCalledWith(
      expect.objectContaining({ email: "user@test.com" })
    );
  });

  it("includes emailRedirectTo pointing at /auth/callback", async () => {
    render(<EmailSignIn />);
    await userEvent.type(screen.getByRole("textbox"), "user@test.com");
    await userEvent.click(screen.getByRole("button", { name: /send link/i }));
    expect(mockSignInWithOtp).toHaveBeenCalledWith(
      expect.objectContaining({
        options: expect.objectContaining({
          emailRedirectTo: expect.stringContaining("/auth/callback"),
        }),
      })
    );
  });

  it("includes a next param on emailRedirectTo when next is passed", async () => {
    render(<EmailSignIn next="/educator" />);
    await userEvent.type(screen.getByRole("textbox"), "user@test.com");
    await userEvent.click(screen.getByRole("button", { name: /send link/i }));
    const call = mockSignInWithOtp.mock.calls[0]?.[0];
    const url = new URL(call.options.emailRedirectTo);
    expect(url.pathname).toBe("/auth/callback");
    expect(url.searchParams.get("next")).toBe("/educator");
  });

  it("omits the next param on emailRedirectTo when next is not passed", async () => {
    render(<EmailSignIn />);
    await userEvent.type(screen.getByRole("textbox"), "user@test.com");
    await userEvent.click(screen.getByRole("button", { name: /send link/i }));
    const call = mockSignInWithOtp.mock.calls[0]?.[0];
    const url = new URL(call.options.emailRedirectTo);
    expect(url.searchParams.has("next")).toBe(false);
  });

  it("shows success confirmation and hides the form after send", async () => {
    render(<EmailSignIn />);
    await userEvent.type(screen.getByRole("textbox"), "user@test.com");
    await userEvent.click(screen.getByRole("button", { name: /send link/i }));
    expect(await screen.findByText(/check your inbox/i)).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });

  it("shows inline error message when signInWithOtp returns an error", async () => {
    mockSignInWithOtp.mockResolvedValueOnce({
      data: {},
      error: { message: "Invalid email address" },
    });
    render(<EmailSignIn />);
    await userEvent.type(screen.getByRole("textbox"), "user@test.com");
    await userEvent.click(screen.getByRole("button", { name: /send link/i }));
    expect(await screen.findByText("Invalid email address")).toBeInTheDocument();
  });

  it("keeps the form visible after an error", async () => {
    mockSignInWithOtp.mockResolvedValueOnce({
      data: {},
      error: { message: "Rate limited" },
    });
    render(<EmailSignIn />);
    await userEvent.type(screen.getByRole("textbox"), "user@test.com");
    await userEvent.click(screen.getByRole("button", { name: /send link/i }));
    await screen.findByText("Rate limited");
    expect(screen.getByRole("textbox")).toBeInTheDocument();
  });

  it("returns to the editable form with the typo'd email prefilled after clicking edit", async () => {
    render(<EmailSignIn />);
    await userEvent.type(screen.getByRole("textbox"), "typo@tset.com");
    await userEvent.click(screen.getByRole("button", { name: /send link/i }));
    await screen.findByText(/check your inbox/i);

    await userEvent.click(screen.getByRole("button", { name: /wrong email/i }));

    const input = screen.getByRole("textbox");
    expect(input).toBeInTheDocument();
    expect(input).toHaveValue("typo@tset.com");
  });
});
