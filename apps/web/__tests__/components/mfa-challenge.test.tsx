import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi, describe, it, expect, beforeEach } from "vitest";
import { MfaChallenge } from "@/components/auth/mfa-challenge";

const mockListFactors = vi.fn();
const mockChallenge = vi.fn();
const mockVerify = vi.fn();

vi.mock("@/lib/supabase-browser", () => ({
  createClient: () => ({
    auth: {
      mfa: {
        listFactors: mockListFactors,
        challenge: mockChallenge,
        verify: mockVerify,
      },
    },
  }),
}));

vi.mock("@/app/(app)/actions", () => ({
  signOut: vi.fn(),
}));

const verifiedFactor = {
  id: "factor-1",
  factor_type: "totp",
  status: "verified",
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-01-01T00:00:00.000Z",
};

describe("MfaChallenge", () => {
  beforeEach(() => {
    mockListFactors.mockReset();
    mockChallenge.mockReset();
    mockVerify.mockReset();
    Object.defineProperty(window, "location", {
      writable: true,
      value: { assign: vi.fn() },
    });
  });

  it("renders the code input once the verified factor loads", async () => {
    mockListFactors.mockResolvedValue({ data: { all: [verifiedFactor], totp: [verifiedFactor] }, error: null });
    render(<MfaChallenge next="/dashboard" />);
    expect(await screen.findByPlaceholderText(/6-digit code/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /verify/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /sign out instead/i })).toBeInTheDocument();
  });

  it("shows an error and disables the form when no verified factor exists", async () => {
    mockListFactors.mockResolvedValue({ data: { all: [], totp: [] }, error: null });
    render(<MfaChallenge next="/dashboard" />);
    expect(await screen.findByText(/no authenticator app found/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/6-digit code/i)).toBeDisabled();
  });

  it("challenges and verifies the code, then navigates to next on success", async () => {
    mockListFactors.mockResolvedValue({ data: { all: [verifiedFactor], totp: [verifiedFactor] }, error: null });
    mockChallenge.mockResolvedValue({ data: { id: "challenge-1" }, error: null });
    mockVerify.mockResolvedValue({ data: { access_token: "t" }, error: null });

    render(<MfaChallenge next="/parent/settings" />);
    await userEvent.type(await screen.findByPlaceholderText(/6-digit code/i), "123456");
    await userEvent.click(screen.getByRole("button", { name: /verify/i }));

    expect(mockChallenge).toHaveBeenCalledWith({ factorId: "factor-1" });
    expect(mockVerify).toHaveBeenCalledWith({
      factorId: "factor-1",
      challengeId: "challenge-1",
      code: "123456",
    });
    expect(window.location.assign).toHaveBeenCalledWith("/parent/settings");
  });

  it("shows an inline error and does not navigate when verification fails", async () => {
    mockListFactors.mockResolvedValue({ data: { all: [verifiedFactor], totp: [verifiedFactor] }, error: null });
    mockChallenge.mockResolvedValue({ data: { id: "challenge-1" }, error: null });
    mockVerify.mockResolvedValue({ data: null, error: { message: "Invalid code" } });

    render(<MfaChallenge next="/dashboard" />);
    await userEvent.type(await screen.findByPlaceholderText(/6-digit code/i), "000000");
    await userEvent.click(screen.getByRole("button", { name: /verify/i }));

    expect(await screen.findByText("Invalid code")).toBeInTheDocument();
    expect(window.location.assign).not.toHaveBeenCalled();
  });
});
