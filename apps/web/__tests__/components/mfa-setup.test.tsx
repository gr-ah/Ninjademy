import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi, describe, it, expect, beforeEach } from "vitest";
import { MfaSetup } from "@/components/parent/mfa-setup";

const mockListFactors = vi.fn();
const mockEnroll = vi.fn();
const mockChallenge = vi.fn();
const mockVerify = vi.fn();
const mockUnenroll = vi.fn();

vi.mock("@/lib/supabase-browser", () => ({
  createClient: () => ({
    auth: {
      mfa: {
        listFactors: mockListFactors,
        enroll: mockEnroll,
        challenge: mockChallenge,
        verify: mockVerify,
        unenroll: mockUnenroll,
      },
    },
  }),
}));

const verifiedFactor = {
  id: "factor-1",
  factor_type: "totp",
  status: "verified",
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-01-01T00:00:00.000Z",
};

describe("MfaSetup", () => {
  beforeEach(() => {
    mockListFactors.mockReset();
    mockEnroll.mockReset();
    mockChallenge.mockReset();
    mockVerify.mockReset();
    mockUnenroll.mockReset();
  });

  it("shows Enable when no verified TOTP factor exists", async () => {
    mockListFactors.mockResolvedValue({ data: { all: [], totp: [] }, error: null });
    render(<MfaSetup />);
    expect(await screen.findByRole("button", { name: /enable/i })).toBeInTheDocument();
    expect(screen.getByText(/not enabled/i)).toBeInTheDocument();
  });

  it("shows Remove and the enrollment date when a verified factor exists", async () => {
    mockListFactors.mockResolvedValue({ data: { all: [verifiedFactor], totp: [verifiedFactor] }, error: null });
    render(<MfaSetup />);
    expect(await screen.findByRole("button", { name: /remove/i })).toBeInTheDocument();
    expect(screen.getByText(/enabled/i)).toBeInTheDocument();
  });

  it("starts enrollment and renders the QR code + secret on Enable", async () => {
    mockListFactors.mockResolvedValue({ data: { all: [], totp: [] }, error: null });
    mockEnroll.mockResolvedValue({
      data: {
        id: "factor-pending",
        type: "totp",
        totp: { qr_code: "<svg></svg>", secret: "ABCD1234", uri: "otpauth://totp/x" },
      },
      error: null,
    });
    render(<MfaSetup />);
    await userEvent.click(await screen.findByRole("button", { name: /enable/i }));
    expect(mockEnroll).toHaveBeenCalledWith(expect.objectContaining({ factorType: "totp" }));
    expect(await screen.findByText("ABCD1234")).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/6-digit code/i)).toBeInTheDocument();
  });

  it("challenges and verifies the entered code, then shows the enrolled state", async () => {
    // Three listFactors() calls in sequence: mount, the stale-unverified-factor
    // check inside handleEnable, then the post-verify refresh.
    mockListFactors.mockResolvedValueOnce({ data: { all: [], totp: [] }, error: null });
    mockListFactors.mockResolvedValueOnce({ data: { all: [], totp: [] }, error: null });
    mockListFactors.mockResolvedValueOnce({ data: { all: [verifiedFactor], totp: [verifiedFactor] }, error: null });
    mockEnroll.mockResolvedValue({
      data: {
        id: "factor-pending",
        type: "totp",
        totp: { qr_code: "<svg></svg>", secret: "ABCD1234", uri: "otpauth://totp/x" },
      },
      error: null,
    });
    mockChallenge.mockResolvedValue({ data: { id: "challenge-1" }, error: null });
    mockVerify.mockResolvedValue({ data: { access_token: "t" }, error: null });

    render(<MfaSetup />);
    await userEvent.click(await screen.findByRole("button", { name: /enable/i }));
    await userEvent.type(screen.getByPlaceholderText(/6-digit code/i), "123456");
    await userEvent.click(screen.getByRole("button", { name: /confirm/i }));

    expect(mockChallenge).toHaveBeenCalledWith({ factorId: "factor-pending" });
    expect(mockVerify).toHaveBeenCalledWith({
      factorId: "factor-pending",
      challengeId: "challenge-1",
      code: "123456",
    });
    expect(await screen.findByRole("button", { name: /remove/i })).toBeInTheDocument();
  });

  it("shows an inline error when verification fails and stays on the code screen", async () => {
    mockListFactors.mockResolvedValue({ data: { all: [], totp: [] }, error: null });
    mockEnroll.mockResolvedValue({
      data: {
        id: "factor-pending",
        type: "totp",
        totp: { qr_code: "<svg></svg>", secret: "ABCD1234", uri: "otpauth://totp/x" },
      },
      error: null,
    });
    mockChallenge.mockResolvedValue({ data: { id: "challenge-1" }, error: null });
    mockVerify.mockResolvedValue({ data: null, error: { message: "Invalid code" } });

    render(<MfaSetup />);
    await userEvent.click(await screen.findByRole("button", { name: /enable/i }));
    await userEvent.type(screen.getByPlaceholderText(/6-digit code/i), "000000");
    await userEvent.click(screen.getByRole("button", { name: /confirm/i }));

    expect(await screen.findByText("Invalid code")).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/6-digit code/i)).toBeInTheDocument();
  });

  it("unenrolls the pending factor when enrollment is cancelled", async () => {
    mockListFactors.mockResolvedValue({ data: { all: [], totp: [] }, error: null });
    mockEnroll.mockResolvedValue({
      data: {
        id: "factor-pending",
        type: "totp",
        totp: { qr_code: "<svg></svg>", secret: "ABCD1234", uri: "otpauth://totp/x" },
      },
      error: null,
    });
    mockUnenroll.mockResolvedValue({ data: { id: "factor-pending" }, error: null });

    render(<MfaSetup />);
    await userEvent.click(await screen.findByRole("button", { name: /enable/i }));
    await userEvent.click(await screen.findByRole("button", { name: /cancel/i }));

    expect(mockUnenroll).toHaveBeenCalledWith({ factorId: "factor-pending" });
    expect(await screen.findByRole("button", { name: /enable/i })).toBeInTheDocument();
  });

  it("removes an enrolled factor after a fresh code challenge", async () => {
    mockListFactors.mockResolvedValue({ data: { all: [verifiedFactor], totp: [verifiedFactor] }, error: null });
    mockChallenge.mockResolvedValue({ data: { id: "challenge-1" }, error: null });
    mockVerify.mockResolvedValue({ data: { access_token: "t" }, error: null });
    mockUnenroll.mockResolvedValue({ data: { id: "factor-1" }, error: null });

    render(<MfaSetup />);
    await userEvent.click(await screen.findByRole("button", { name: /remove/i }));
    await userEvent.type(screen.getByPlaceholderText(/6-digit code/i), "123456");
    await userEvent.click(screen.getByRole("button", { name: /^remove$/i }));

    expect(mockChallenge).toHaveBeenCalledWith({ factorId: "factor-1" });
    expect(mockVerify).toHaveBeenCalledWith({
      factorId: "factor-1",
      challengeId: "challenge-1",
      code: "123456",
    });
    expect(mockUnenroll).toHaveBeenCalledWith({ factorId: "factor-1" });
    expect(await screen.findByRole("button", { name: /enable/i })).toBeInTheDocument();
  });

  it("shows an inline error and does not unenroll when the removal code is wrong", async () => {
    mockListFactors.mockResolvedValue({ data: { all: [verifiedFactor], totp: [verifiedFactor] }, error: null });
    mockChallenge.mockResolvedValue({ data: { id: "challenge-1" }, error: null });
    mockVerify.mockResolvedValue({ data: null, error: { message: "Invalid code" } });

    render(<MfaSetup />);
    await userEvent.click(await screen.findByRole("button", { name: /remove/i }));
    await userEvent.type(screen.getByPlaceholderText(/6-digit code/i), "000000");
    await userEvent.click(screen.getByRole("button", { name: /^remove$/i }));

    expect(await screen.findByText("Invalid code")).toBeInTheDocument();
    expect(mockUnenroll).not.toHaveBeenCalled();
  });
});
