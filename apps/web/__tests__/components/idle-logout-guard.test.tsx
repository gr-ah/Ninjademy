import { render, screen, act, fireEvent } from "@testing-library/react";
import { vi, describe, it, expect, beforeEach, afterEach } from "vitest";
import { IdleLogoutGuard } from "@/components/idle-logout-guard";
import { IDLE_TIMEOUT_MS, IDLE_WARNING_MS } from "@/lib/use-idle-timeout";

const mockSignOut = vi.fn().mockResolvedValue({ error: null });

vi.mock("@/lib/supabase-browser", () => ({
  createClient: () => ({ auth: { signOut: mockSignOut } }),
}));

describe("IdleLogoutGuard", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    mockSignOut.mockClear();
    Object.defineProperty(window, "location", {
      writable: true,
      value: { assign: vi.fn() },
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("renders nothing before the warning threshold", () => {
    render(<IdleLogoutGuard />);
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it("shows the warning dialog once idle for timeoutMs - warningMs", () => {
    render(<IdleLogoutGuard />);

    act(() => {
      vi.advanceTimersByTime(IDLE_TIMEOUT_MS - IDLE_WARNING_MS);
    });

    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    expect(screen.getByText("Still there?")).toBeInTheDocument();
  });

  it("signs out and redirects once the full idle timeout elapses", async () => {
    render(<IdleLogoutGuard />);

    await act(async () => {
      vi.advanceTimersByTime(IDLE_TIMEOUT_MS);
      await vi.runOnlyPendingTimersAsync();
    });

    expect(mockSignOut).toHaveBeenCalledTimes(1);
    expect(window.location.assign).toHaveBeenCalledWith("/");
  });

  it("moves focus onto the 'I'm still here' button when the warning appears", () => {
    render(<IdleLogoutGuard />);

    act(() => {
      vi.advanceTimersByTime(IDLE_TIMEOUT_MS - IDLE_WARNING_MS);
    });

    expect(screen.getByRole("button", { name: "I'm still here" })).toHaveFocus();
  });

  it("dismisses the warning and does not sign out when clicking 'I'm still here'", () => {
    render(<IdleLogoutGuard />);

    act(() => {
      vi.advanceTimersByTime(IDLE_TIMEOUT_MS - IDLE_WARNING_MS);
    });
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "I'm still here" }));
    });

    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(mockSignOut).not.toHaveBeenCalled();
  });
});
