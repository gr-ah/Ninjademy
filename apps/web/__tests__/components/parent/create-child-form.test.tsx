import { render, screen } from "@testing-library/react";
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
// actually submits. Tests that assert the call args override name/email/password.
async function fillRequired(
  { name = "Alex", email = "alex@example.com", password = "securepass1" } = {}
) {
  await userEvent.type(screen.getByLabelText("Name"), name);
  await userEvent.type(screen.getByLabelText("Email"), email);
  await userEvent.type(screen.getByLabelText("Password"), password);
  await userEvent.selectOptions(screen.getByLabelText("Birth month"), "6");
  await userEvent.selectOptions(screen.getByLabelText("Birth year"), "2015");
}

describe("CreateChildForm", () => {
  it("renders name, email, and password inputs", () => {
    render(<CreateChildForm />);
    expect(screen.getByLabelText("Name")).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toBeInTheDocument();
    expect(screen.getByLabelText("Password")).toBeInTheDocument();
  });

  it("renders the submit button", () => {
    render(<CreateChildForm />);
    expect(screen.getByRole("button", { name: "Create account" })).toBeInTheDocument();
  });

  it("calls createChildAccount with trimmed name, email, password, and birth date on submit", async () => {
    mockCreateChildAccount.mockResolvedValue({ error: null });
    render(<CreateChildForm />);
    await fillRequired({ name: "  Alex  ", email: "  alex@example.com  " });
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(mockCreateChildAccount).toHaveBeenCalledWith("Alex", "alex@example.com", "securepass1", 6, 2015, undefined);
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
    mockCreateChildAccount.mockResolvedValue({ error: "Email already in use" });
    render(<CreateChildForm />);
    await fillRequired({ email: "taken@example.com" });
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByText("Email already in use")).toBeInTheDocument();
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
    expect(screen.getByLabelText("Email")).toBeDisabled();
    expect(screen.getByLabelText("Password")).toBeDisabled();
    resolve({ error: null });
  });
});
