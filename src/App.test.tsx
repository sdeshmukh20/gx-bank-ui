import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "./App";

afterEach(() => cleanup());

vi.mock("./hooks/useDashboardMessage", () => ({
  useDashboardMessage: vi.fn(),
}));

vi.mock("./hooks/useOidcAuth", () => ({
  useOidcAuth: vi.fn(() => ({
    status: "anonymous",
    token: null,
    error: null,
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
  })),
}));

vi.mock("./api/bankingApi", () => {
  class BankingApiError extends Error {
    constructor(
      public readonly status:
        | "unauthenticated"
        | "forbidden"
        | "missing"
        | "conflict"
        | "validation"
        | "server"
        | "unavailable",
      public readonly httpStatus: number,
      public readonly code: string | null,
      public readonly field: string | null,
      public readonly requestId: string | null,
      public readonly reason: string | null = null,
    ) {
      super(code ?? "banking-request-failed");
    }
  }
  return {
    BankingApiError,
    getCustomerAccounts: vi.fn().mockResolvedValue([]),
    getCustomerBeneficiaries: vi.fn().mockResolvedValue([]),
    createAccount: vi.fn(),
    addBeneficiary: vi.fn(),
    getPendingUsers: vi.fn().mockResolvedValue([]),
    getPendingUser: vi.fn().mockResolvedValue({
      subjectId: "vidhan-1",
      username: "vidhan",
      firstName: "Vidhan",
      lastName: "User",
      email: "vidhan@example.com",
      status: "PENDING",
    }),
    assignUserRole: vi.fn().mockResolvedValue({
      subjectId: "vidhan-1",
      role: "CUSTOMER",
      status: "ASSIGNED",
    }),
    getMyProfile: vi.fn().mockResolvedValue({
      subjectId: "profile-1",
      username: "vidhan",
      firstName: "Vidhan",
      lastName: "User",
      email: "vidhan@example.com",
      role: "CUSTOMER",
      status: "ACTIVE",
    }),
    getAdminDashboardSummary: vi.fn().mockResolvedValue({
      totalCustomers: 4,
      totalAccounts: 7,
      ifscAccountCounts: [],
    }),
  };
});

import { useDashboardMessage } from "./hooks/useDashboardMessage";
import { useOidcAuth } from "./hooks/useOidcAuth";
import {
  assignUserRole,
  BankingApiError,
  getCustomerAccounts,
  getPendingUsers,
} from "./api/bankingApi";

const mockedHook = vi.mocked(useDashboardMessage);
const mockedAuth = vi.mocked(useOidcAuth);
const mockedAccounts = vi.mocked(getCustomerAccounts);
const mockedPendingUsers = vi.mocked(getPendingUsers);

describe("GX public dashboard", () => {
  it("shows a loading state while pending", () => {
    mockedHook.mockReturnValue({
      status: "loading",
      message: null,
      requestId: null,
    });
    render(<App />);
    expect(screen.getByRole("status")).toHaveTextContent(
      "Loading dashboard message…",
    );
  });

  it("renders the exact dashboard message", () => {
    mockedHook.mockReturnValue({
      status: "success",
      message: "Hello, this is GX Bank",
      requestId: "req-123",
    });
    render(<App />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Hello, this is GX Bank",
    );
  });

  it("shows unavailable state and preserves the support request ID", () => {
    mockedHook.mockReturnValue({
      status: "unavailable",
      message: null,
      requestId: "req-503",
    });
    render(<App />);
    expect(screen.getByRole("alert")).toHaveTextContent(
      "GX Bank service unavailable",
    );
    expect(screen.getByText("Support request ID: req-503")).toBeInTheDocument();
  });

  it("shows anonymous sign-in and registration controls", () => {
    mockedHook.mockReturnValue({
      status: "success",
      message: "Hello, this is GX Bank",
      requestId: null,
    });
    render(<App />);
    expect(screen.getByRole("button", { name: "Sign in" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Register" })).toBeVisible();
  });
});

function roleToken(role: "ADMIN" | "CUSTOMER") {
  const payload = btoa(JSON.stringify({ realm_access: { roles: [role] } }))
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
  return `header.${payload}.signature`;
}

function authenticatedRole(role: "ADMIN" | "CUSTOMER") {
  mockedAuth.mockReturnValue({
    status: "authenticated",
    token: {
      accessToken: roleToken(role),
      idToken: null,
      expiresAt: Date.now() + 60_000,
    },
    error: null,
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
  } as ReturnType<typeof useOidcAuth>);
}

describe("role-aware banking navigation", () => {
  it("marks the current admin navigation destination and updates it on navigation", async () => {
    window.history.replaceState({}, "", "/");
    authenticatedRole("ADMIN");
    render(<App />);
    const dashboardButton = screen.getByRole("button", { name: "Dashboard" });
    expect(dashboardButton).toHaveAttribute("aria-current", "page");
    const accountsButton = screen.getByRole("button", { name: "Accounts" });
    await userEvent.setup().click(accountsButton);
    expect(accountsButton).toHaveAttribute("aria-current", "page");
    expect(dashboardButton).not.toHaveAttribute("aria-current");
    window.history.replaceState({}, "", "/");
  });

  it("shows the ADMIN dashboard and keeps account creation under Accounts", async () => {
    authenticatedRole("ADMIN");
    render(<App />);

    expect(
      await screen.findByRole("heading", { name: "Dashboard" }),
    ).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Add Beneficiary" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "View Beneficiaries" }),
    ).not.toBeInTheDocument();

    expect(
      screen.queryByRole("button", { name: /Create account/ }),
    ).not.toBeInTheDocument();
    const accountsButton = await screen.findByRole("button", {
      name: "Accounts",
    });
    await userEvent.setup().click(accountsButton);
    expect(screen.getByText("Select a customer")).toBeVisible();
    expect(
      screen.getByRole("button", { name: "View customers" }),
    ).toBeVisible();
  });

  it("shows only CUSTOMER controls and does not expose prohibited beneficiary actions", () => {
    authenticatedRole("CUSTOMER");
    mockedAccounts.mockResolvedValue([]);
    render(<App />);

    expect(screen.getByRole("button", { name: "Accounts" })).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Add Beneficiary" }),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "View Beneficiaries" }),
    ).toBeVisible();
    expect(
      screen.queryByRole("button", { name: /Edit|Delete|Transfer|External/ }),
    ).not.toBeInTheDocument();
  });

  it("renders forbidden as role-safe denial without server details", async () => {
    authenticatedRole("CUSTOMER");
    mockedAccounts.mockRejectedValue(
      new BankingApiError("forbidden", 403, "ER_403", null, "support-403"),
    );
    render(<App />);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "You do not have permission",
    );
    expect(screen.queryByText(/ER_403/)).not.toBeInTheDocument();
  });

  it("renders sanitized 500 support context", async () => {
    authenticatedRole("CUSTOMER");
    mockedAccounts.mockRejectedValue(
      new BankingApiError("server", 500, "INTERNAL_STACK", null, "support-500"),
    );
    render(<App />);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "banking service could not complete",
    );
    expect(screen.getByText("Support request ID: support-500")).toBeVisible();
    expect(screen.queryByText(/INTERNAL_STACK/)).not.toBeInTheDocument();
  });

  it("renders missing, conflict, and validation states safely", async () => {
    authenticatedRole("CUSTOMER");

    window.history.pushState({}, "", "/accounts");
    mockedAccounts.mockRejectedValue(
      new BankingApiError("missing", 404, null, null, "support-404"),
    );
    const missingRender = render(<App />);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "could not be found",
    );
    missingRender.unmount();

    window.history.pushState({}, "", "/accounts");
    mockedAccounts.mockRejectedValue(
      new BankingApiError("conflict", 409, "ER_CONFLICT", null, "support-409"),
    );
    const conflictRender = render(<App />);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "conflicts with existing",
    );
    expect(screen.getByText("Code: ER_CONFLICT")).toBeVisible();
    conflictRender.unmount();

    window.history.pushState({}, "", "/beneficiaries/add");
    render(<App />);
    const accountNumber = screen.getByLabelText("Account number");
    const user = userEvent.setup();
    await user.type(accountNumber, "123");
    await user.type(screen.getByLabelText("IFSC"), "GXBK0001234");
    await user.type(screen.getByLabelText("Nickname"), "Home");
    await user.click(screen.getByRole("button", { name: "Add beneficiary" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Account number must contain exactly 12 digits.",
    );
    expect(
      screen.getAllByText("Account number must contain exactly 12 digits."),
    ).not.toHaveLength(0);
    expect(accountNumber).toHaveClass("field-invalid");
  });

  it("renders unauthenticated backend errors without redirecting to Keycloak logout", async () => {
    authenticatedRole("CUSTOMER");
    window.history.pushState({}, "", "/accounts");
    mockedAccounts.mockRejectedValue(
      new BankingApiError(
        "unauthenticated",
        401,
        "ER_401",
        null,
        "support-401",
      ),
    );

    render(<App />);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "backend could not validate",
    );
    expect(
      screen.getByRole("heading", { name: "Your accounts" }),
    ).toBeVisible();
  });

  it("shows pending registered users and role assignment controls for ADMIN", async () => {
    authenticatedRole("ADMIN");
    window.history.pushState({}, "", "/pending-users");
    mockedPendingUsers.mockResolvedValue([
      {
        subjectId: "vidhan-1",
        username: "vidhan",
        firstName: "Vidhan",
        lastName: "User",
        email: "vidhan@example.com",
        status: "PENDING",
      },
    ]);

    render(<App />);

    expect(
      await screen.findByRole("heading", { name: "Pending requests" }),
    ).toBeVisible();
    expect(await screen.findByText("vidhan")).toBeVisible();
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Review" }));
    expect(
      await screen.findByRole("button", { name: "Assign Customer" }),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Assign Admin" })).toBeVisible();
    expect(screen.getByRole("heading", { name: "Review user details" })).toBeVisible();
    expect(screen.getByText("Pending approval")).toBeVisible();
    expect(screen.queryByText("vidhan-1")).not.toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("button", { name: "Assign Customer" }));
    expect(assignUserRole).toHaveBeenCalledWith(expect.any(String), "vidhan-1", "CUSTOMER");
  });

  it("shows role approval pending instead of public dashboard for unassigned users", () => {
    window.history.pushState({}, "", "/");
    authenticatedPendingUser("vidhan");
    render(<App />);

    expect(
      screen.getByRole("heading", {
        name: "Your Bank role request is pending",
      }),
    ).toBeVisible();
    expect(screen.getByText(/vidhan/i)).toBeVisible();
    expect(screen.getByRole("button", { name: "Sign out" })).toBeVisible();
  });

  it("shows only a secure sign-in progress state during authentication callback", () => {
    window.history.pushState({}, "", "/");
    mockedAuth.mockReturnValue({
      status: "authenticating",
      token: null,
      error: null,
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
    } as ReturnType<typeof useOidcAuth>);

    render(<App />);

    expect(screen.getByRole("status")).toHaveTextContent(
      "Completing secure sign-in…",
    );
    expect(
      screen.queryByRole("button", { name: "Sign in" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Register" }),
    ).not.toBeInTheDocument();
  });

  it("shows only a signing-out progress state during logout", () => {
    window.history.pushState({}, "", "/");
    mockedAuth.mockReturnValue({
      status: "logout-in-progress",
      token: null,
      error: null,
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
    } as ReturnType<typeof useOidcAuth>);

    render(<App />);

    expect(screen.getByRole("status")).toHaveTextContent("Signing out…");
    expect(
      screen.queryByRole("button", { name: "Sign in" }),
    ).not.toBeInTheDocument();
  });
});

function authenticatedPendingUser(username = "vidhan") {
  const payload = btoa(
    JSON.stringify({
      preferred_username: username,
      realm_access: { roles: ["default-roles-gxbank"] },
    }),
  )
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
  mockedAuth.mockReturnValue({
    status: "authenticated",
    token: {
      accessToken: `header.${payload}.signature`,
      idToken: null,
      expiresAt: Date.now() + 60_000,
    },
    error: null,
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
  } as ReturnType<typeof useOidcAuth>);
}
