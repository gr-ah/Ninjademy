import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi, describe, it, expect, beforeEach } from "vitest";
import { OnboardingForm } from "@/components/auth/onboarding-form";

const { mockReplace } = vi.hoisted(() => ({ mockReplace: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mockReplace }),
}));

const mockSubmitOnboarding = vi.fn();
vi.mock("@/app/onboarding/actions", () => ({
  submitOnboarding: (...args: unknown[]) => mockSubmitOnboarding(...args),
}));

vi.mock("@/app/(app)/actions", () => ({
  signOut: vi.fn(),
}));

async function fillAndSubmit(intentLabel: RegExp) {
  await userEvent.selectOptions(screen.getByLabelText("Birth month"), "6");
  await userEvent.selectOptions(screen.getByLabelText("Birth year"), "1990");
  await userEvent.click(screen.getByRole("radio", { name: intentLabel }));
  await userEvent.click(screen.getByRole("button", { name: "Continue" }));
}

describe("OnboardingForm", () => {
  beforeEach(() => {
    mockReplace.mockClear();
    mockSubmitOnboarding.mockReset();
    mockSubmitOnboarding.mockResolvedValue({ ok: true });
  });

  it("renders Learner, Parent, and Educator options", () => {
    render(<OnboardingForm />);
    expect(screen.getByRole("radio", { name: /Learner/ })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /Parent/ })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /Educator/ })).toBeInTheDocument();
  });

  it("redirects to /educator when Educator is selected, regardless of next", async () => {
    render(<OnboardingForm next="/dashboard" />);
    await fillAndSubmit(/Educator/);
    expect(mockSubmitOnboarding).toHaveBeenCalledWith("6", "1990", "educator");
    expect(mockReplace).toHaveBeenCalledWith("/educator");
  });

  it("redirects to next when Educator is selected and next was already /educator", async () => {
    render(<OnboardingForm next="/educator" />);
    await fillAndSubmit(/Educator/);
    expect(mockReplace).toHaveBeenCalledWith("/educator");
  });

  it("redirects to next (not /educator) when Parent is selected", async () => {
    render(<OnboardingForm next="/dashboard" />);
    await fillAndSubmit(/Parent/);
    expect(mockSubmitOnboarding).toHaveBeenCalledWith("6", "1990", "parent");
    expect(mockReplace).toHaveBeenCalledWith("/dashboard");
  });

  it("falls back to /dashboard when Learner is selected and no next was passed", async () => {
    render(<OnboardingForm />);
    await fillAndSubmit(/Learner/);
    expect(mockReplace).toHaveBeenCalledWith("/dashboard");
  });
});
