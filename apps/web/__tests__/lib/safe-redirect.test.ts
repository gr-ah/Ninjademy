import { describe, it, expect } from "vitest";
import { safeRedirectPath } from "@/lib/safe-redirect";

describe("safeRedirectPath", () => {
  it("returns a plain same-origin path unchanged", () => {
    expect(safeRedirectPath("/educator", "/dashboard")).toBe("/educator");
    expect(safeRedirectPath("/parent/settings?tab=billing", "/dashboard")).toBe(
      "/parent/settings?tab=billing"
    );
  });

  it("falls back for null/undefined/empty input", () => {
    expect(safeRedirectPath(null, "/dashboard")).toBe("/dashboard");
    expect(safeRedirectPath(undefined, "/dashboard")).toBe("/dashboard");
    expect(safeRedirectPath("", "/dashboard")).toBe("/dashboard");
  });

  it("falls back for an absolute URL", () => {
    expect(safeRedirectPath("https://evil.com", "/dashboard")).toBe("/dashboard");
    expect(safeRedirectPath("http://evil.com/phish", "/dashboard")).toBe("/dashboard");
  });

  it("falls back for a protocol-relative path", () => {
    expect(safeRedirectPath("//evil.com", "/dashboard")).toBe("/dashboard");
  });

  it("falls back for a backslash path (normalizes to // in Chrome/Edge)", () => {
    expect(safeRedirectPath("/\\evil.com", "/dashboard")).toBe("/dashboard");
  });

  it("strips embedded tab/newline/CR before validating, closing the control-character bypass", () => {
    // Browsers strip these characters anywhere in a URL before parsing, so
    // without stripping first, this would pass the regex as "same-origin"
    // yet actually navigate to //evil.com once the browser normalizes it.
    expect(safeRedirectPath("/\t/evil.com", "/dashboard")).toBe("/dashboard");
    expect(safeRedirectPath("/\n/evil.com", "/dashboard")).toBe("/dashboard");
    expect(safeRedirectPath("/\r/evil.com", "/dashboard")).toBe("/dashboard");
  });

  it("falls back for a relative path with no leading slash", () => {
    expect(safeRedirectPath("dashboard", "/dashboard")).toBe("/dashboard");
  });
});
