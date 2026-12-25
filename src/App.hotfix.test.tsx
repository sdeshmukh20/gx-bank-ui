import { act, cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import { useOidcAuth } from "./hooks/useOidcAuth";
import {
  getAdminCustomer,
  getAdminDashboardSummary,
  getCustomerAccounts,
  getCustomerBeneficiaries,
  listAdminIfscCodes,
} from "./api/bankingApi";

vi.mock("./hooks/useOidcAuth", () => ({ useOidcAuth: vi.fn() }));
vi.mock("./api/bankingApi", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./api/bankingApi")>()),
  getCustomerAccounts: vi.fn(),
  getCustomerBeneficiaries: vi.fn(),
  getAdminCustomer: vi.fn(),
  getAdminDashboardSummary: vi.fn(),
  listAdminIfscCodes: vi.fn(),
}));

const account = {
  accountNumber: "123456789012",
  ifscCode: "MUMB",
  currency: "INR" as const,
  balance: 10000,
  status: "ACTIVE" as const,
  customerSubjectId: "customer-1",
};

function signIn(role: "ADMIN" | "CUSTOMER") {
  const payload = btoa(JSON.stringify({ realm_access: { roles: [role] } }));
  vi.mocked(useOidcAuth).mockReturnValue({
    status: "authenticated",
    token: {
      accessToken: `header.${payload}.signature`,
      idToken: null,
      expiresAt: Date.now() + 60000,
    },
    error: null,
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getCustomerAccounts).mockResolvedValue([account]);
  vi.mocked(getCustomerBeneficiaries).mockResolvedValue([]);
  vi.mocked(getAdminDashboardSummary).mockResolvedValue({
    totalCustomers: 4,
    totalAccounts: 7,
    ifscAccountCounts: [
      {
        ifscCode: "MUMB",
        city: "Mumbai",
        state: "Maharashtra",
        accountCount: 7,
      },
    ],
  });
  vi.mocked(listAdminIfscCodes).mockResolvedValue([]);
});
afterEach(() => {
  cleanup();
  window.history.replaceState({}, "", "/");
});

describe("hotfixv3 account IFSC display", () => {
  it("shows the account number and IFSC in each customer account card", async () => {
    signIn("CUSTOMER");
    window.history.replaceState({}, "", "/accounts");
    render(<App />);

    const number = await screen.findByText(account.accountNumber);
    const card = number.closest("article");
    expect(card).not.toBeNull();
    expect(within(card!).getByText("IFSC code")).toBeVisible();
    expect(within(card!).getByText("MUMB")).toBeVisible();
  });

  it("shows IFSC beside the account number in admin customer account rows", async () => {
    signIn("ADMIN");
    const detail = {
      subjectId: "customer-1",
      username: "synthetic-customer",
      enabled: true,
      locked: false,
      accounts: [account],
    };
    vi.mocked(getAdminCustomer).mockResolvedValue(detail);
    window.history.replaceState({}, "", "/customers/customer-1");
    render(<App />);

    const number = await screen.findByText(account.accountNumber);
    const row = number.closest("tr");
    expect(row).not.toBeNull();
    expect(
      screen.getByRole("columnheader", { name: "IFSC code" }),
    ).toBeVisible();
    expect(within(row!).getByText("MUMB")).toBeVisible();
  });
});

describe("consolidated ADMIN dashboard", () => {
  it("shows overview loading feedback until admin metrics arrive", async () => {
    signIn("ADMIN");
    let resolveSummary!: (
      summary: Awaited<ReturnType<typeof getAdminDashboardSummary>>,
    ) => void;
    vi.mocked(getAdminDashboardSummary).mockReturnValue(
      new Promise((resolve) => {
        resolveSummary = resolve;
      }),
    );
    render(<App />);

    expect(screen.getByRole("status")).toHaveTextContent(
      "Loading administration overview…",
    );
    expect(screen.queryByText("Account operations")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Account operations panel" }),
    ).not.toBeInTheDocument();

    await act(async () => {
      resolveSummary({
        totalCustomers: 4,
        totalAccounts: 7,
        ifscAccountCounts: [],
      });
    });

    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(await screen.findByText("Total customers")).toBeVisible();
    expect(screen.getByText("No account breakdown available.")).toBeVisible();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("shows the IFSC summary without the removed account-creation sections", async () => {
    signIn("ADMIN");
    render(<App />);

    expect(
      await screen.findByRole("heading", { level: 1, name: "Dashboard" }),
    ).toBeVisible();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.queryByText("Account operations")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Account operations panel" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Create account" }),
    ).not.toBeInTheDocument();
    expect(
      await screen.findByRole("heading", {
        name: "Accounts by IFSC code and city",
      }),
    ).toBeVisible();
    expect(screen.getAllByRole("table")).toHaveLength(1);
    expect(screen.getByText("Mumbai")).toBeVisible();
    expect(
      screen.queryByText("No account breakdown available."),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText("4", { selector: ".metric-grid h2" }),
    ).toBeVisible();

    const navigation = screen.getByRole("navigation", {
      name: "Primary navigation",
    });
    expect(
      within(navigation).getByRole("button", { name: "Dashboard" }),
    ).toBeVisible();
    expect(
      within(navigation).queryByRole("button", { name: "Admin Dashboard" }),
    ).not.toBeInTheDocument();
    expect(getAdminDashboardSummary).toHaveBeenCalledOnce();
  });

  it("redirects the legacy ADMIN path to the single root Dashboard", async () => {
    signIn("ADMIN");
    window.history.replaceState({}, "", "/admin-dashboard");
    render(<App />);

    expect(
      await screen.findByRole("heading", { level: 1, name: "Dashboard" }),
    ).toBeVisible();
    expect(window.location.pathname).toBe("/");
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getAllByRole("table")).toHaveLength(1);
  });

  it("leaves the CUSTOMER dashboard and navigation unchanged", async () => {
    signIn("CUSTOMER");
    render(<App />);

    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "Your banking dashboard",
      }),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Add Beneficiary" }),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "View Beneficiaries" }),
    ).toBeVisible();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Admin Dashboard" }),
    ).not.toBeInTheDocument();
    expect(getAdminDashboardSummary).not.toHaveBeenCalled();
  });
});
