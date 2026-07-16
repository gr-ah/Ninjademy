import { renderHook, act } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { useIdleTimeout } from "@/lib/use-idle-timeout";

describe("useIdleTimeout", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("does not warn or time out before timeoutMs elapses", () => {
    const onTimeout = vi.fn();
    const { result } = renderHook(() => useIdleTimeout({ timeoutMs: 1000, warningMs: 200, onTimeout }));

    act(() => {
      vi.advanceTimersByTime(700);
    });

    expect(result.current.warning).toBe(false);
    expect(onTimeout).not.toHaveBeenCalled();
  });

  it("shows a warning warningMs before the timeout fires", () => {
    const onTimeout = vi.fn();
    const { result } = renderHook(() => useIdleTimeout({ timeoutMs: 1000, warningMs: 200, onTimeout }));

    act(() => {
      vi.advanceTimersByTime(850);
    });

    expect(result.current.warning).toBe(true);
    expect(onTimeout).not.toHaveBeenCalled();
  });

  it("calls onTimeout once timeoutMs elapses with no activity", () => {
    const onTimeout = vi.fn();
    renderHook(() => useIdleTimeout({ timeoutMs: 1000, warningMs: 200, onTimeout }));

    act(() => {
      vi.advanceTimersByTime(1000);
    });

    expect(onTimeout).toHaveBeenCalledTimes(1);
  });

  it("resets the timer on tracked activity, preventing timeout", () => {
    const onTimeout = vi.fn();
    renderHook(() => useIdleTimeout({ timeoutMs: 1000, warningMs: 200, onTimeout }));

    act(() => {
      vi.advanceTimersByTime(900);
      window.dispatchEvent(new Event("keydown"));
      vi.advanceTimersByTime(900);
    });

    expect(onTimeout).not.toHaveBeenCalled();
  });

  it("ignores untracked events like mousemove", () => {
    const onTimeout = vi.fn();
    renderHook(() => useIdleTimeout({ timeoutMs: 1000, warningMs: 200, onTimeout }));

    act(() => {
      vi.advanceTimersByTime(900);
      window.dispatchEvent(new Event("mousemove"));
      vi.advanceTimersByTime(200);
    });

    expect(onTimeout).toHaveBeenCalledTimes(1);
  });

  it("stayActive() clears the warning and restarts the timer", () => {
    const onTimeout = vi.fn();
    const { result } = renderHook(() => useIdleTimeout({ timeoutMs: 1000, warningMs: 200, onTimeout }));

    act(() => {
      vi.advanceTimersByTime(850);
    });
    expect(result.current.warning).toBe(true);

    act(() => {
      result.current.stayActive();
    });
    expect(result.current.warning).toBe(false);

    act(() => {
      vi.advanceTimersByTime(900);
    });
    expect(onTimeout).not.toHaveBeenCalled();
  });

  it("removes its event listeners on unmount", () => {
    const removeSpy = vi.spyOn(window, "removeEventListener");
    const onTimeout = vi.fn();
    const { unmount } = renderHook(() => useIdleTimeout({ timeoutMs: 1000, warningMs: 200, onTimeout }));

    unmount();

    expect(removeSpy).toHaveBeenCalledWith("keydown", expect.any(Function));
    removeSpy.mockRestore();
  });
});
