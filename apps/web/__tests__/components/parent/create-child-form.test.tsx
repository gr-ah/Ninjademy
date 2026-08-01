import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi, describe, it, expect, beforeEach } from "vitest";
import { CreateChildForm } from "@/components/parent/create-child-form";

const { mockPush, mockCreateChildAccount } = vi.hoisted(() => ({
  mockPush: vi.fn(),
  mockCreateChildAccount: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
}));

vi.mock("@/app/(app)/parent/actions", () => ({
  createChildAccount: mockCreateChildAccount,
}));

beforeEach(() => {
  vi.clearAllMocks();
  mockPush.mockClear();
});

// Fills every required field (incl. the birth month/year selects) so the form
// actually submits. Tests that assert the call args override name/username/password.
async function fillRequired(
  { name = "Alex", username = "alex_01", password = "securepass1" } = {}
) {
  await userEvent.type(screen.getByLabelText("Name"), name);
  await userEvent.type(screen.getByLabelText("Username"), username);
  await userEvent.type(screen.getByLabelText("Password"), password);
  await userEvent.selectOptions(screen.getByLabelText("Birth month"), "6");
  await userEvent.selectOptions(screen.getByLabelText("Birth year"), "2015");
}

describe("CreateChildForm", () => {
  it("renders name, username, and password inputs", () => {
    render(<CreateChildForm />);
    expect(screen.getByLabelText("Name")).toBeInTheDocument();
    expect(screen.getByLabelText("Username")).toBeInTheDocument();
    expect(screen.getByLabelText("Password")).toBeInTheDocument();
  });

  it("renders the submit button", () => {
    render(<CreateChildForm />);
    expect(screen.getByRole("button", { name: "Create account" })).toBeInTheDocument();
  });

  it("calls createChildAccount with trimmed name, username, password, and birth date on submit", async () => {
    mockCreateChildAccount.mockResolvedValue({ error: null });
    render(<CreateChildForm />);
    await fillRequired({ name: "  Alex  ", username: "  alex_01  " });
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(mockCreateChildAccount).toHaveBeenCalledWith(
      "Alex",
      "alex_01",
      "securepass1",
      6,
      2015,
      undefined,
      undefined,
      undefined
    );
  });

  it("shows loading state while the request is in flight", async () => {
    let resolve!: (v: { error: null }) => void;
    mockCreateChildAccount.mockReturnValue(new Promise((r) => { resolve = r; }));
    render(<CreateChildForm />);
    await fillRequired();
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(screen.getByRole("button", { name: "Creating…" })).toBeDisabled();
    resolve({ error: null });
  });

  it("shows an error message returned by the action", async () => {
    mockCreateChildAccount.mockResolvedValue({ error: "That username is taken — try another." });
    render(<CreateChildForm />);
    await fillRequired();
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByText("That username is taken — try another.")).toBeInTheDocument();
  });

  it("redirects to /parent/dashboard on success", async () => {
    mockCreateChildAccount.mockResolvedValue({ error: null });
    render(<CreateChildForm />);
    await fillRequired();
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));
    await screen.findByText(/Child account created/);
    expect(mockPush).toHaveBeenCalledWith("/parent/dashboard");
  });

  it("disables inputs while loading", async () => {
    let resolve!: (v: { error: null }) => void;
    mockCreateChildAccount.mockReturnValue(new Promise((r) => { resolve = r; }));
    render(<CreateChildForm />);
    await fillRequired();
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(screen.getByLabelText("Name")).toBeDisabled();
    expect(screen.getByLabelText("Username")).toBeDisabled();
    expect(screen.getByLabelText("Password")).toBeDisabled();
    resolve({ error: null });
  });

  describe("starting belts (Pro-gated)", () => {
    it("does not render the belt picker when hasPro is false", () => {
      render(<CreateChildForm hasPro={false} />);
      expect(screen.queryByRole("radiogroup", { name: "Math" })).not.toBeInTheDocument();
    });

    it("does not render the belt picker by default (hasPro omitted)", () => {
      render(<CreateChildForm />);
      expect(screen.queryByRole("radiogroup", { name: "Math" })).not.toBeInTheDocument();
    });

    it("renders a belt picker per subject, defaulting to White Belt, when hasPro is true", () => {
      render(<CreateChildForm hasPro={true} />);
      for (const subject of ["Math", "Reading", "Science", "Writing", "Coding"]) {
        const group = screen.getByRole("radiogroup", { name: subject });
        expect(within(group).getByRole("radio", { name: "White Belt" })).toHaveAttribute("aria-checked", "true");
      }
    });

    it("submits White Belt (level 1) for every subject when hasPro but nothing is changed", async () => {
      mockCreateChildAccount.mockResolvedValue({ error: null });
      render(<CreateChildForm hasPro={true} />);
      await fillRequired();
      await userEvent.click(screen.getByRole("button", { name: "Create account" }));
      expect(mockCreateChildAccount).toHaveBeenCalledWith(
        "Alex",
        "alex_01",
        "securepass1",
        6,
        2015,
        undefined,
        undefined,
        { math: 1, reading: 1, science: 1, writing: 1, coding: 1 }
      );
    });

    it("converts a chosen belt to the right starting level for a Pro parent", async () => {
      mockCreateChildAccount.mockResolvedValue({ error: null });
      render(<CreateChildForm hasPro={true} />);
      await fillRequired();
      const mathGroup = screen.getByRole("radiogroup", { name: "Math" });
      await userEvent.click(within(mathGroup).getByRole("radio", { name: "Yellow Belt" })); // -> level 11
      await userEvent.click(screen.getByRole("button", { name: "Create account" }));
      expect(mockCreateChildAccount).toHaveBeenCalledWith(
        "Alex",
        "alex_01",
        "securepass1",
        6,
        2015,
        undefined,
        undefined,
        { math: 11, reading: 1, science: 1, writing: 1, coding: 1 }
      );
    });
  });
});
