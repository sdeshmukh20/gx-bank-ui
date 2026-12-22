import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import { useOidcAuth } from "./hooks/useOidcAuth";
import {
  getAdminCustomer,
  getCustomerAccounts,
  listAdminIfscCodes,
} from "./api/bankingApi";

vi.mock("./hooks/useOidcAuth", () => ({ useOidcAuth: vi.fn() }));
vi.mock("./api/bankingApi", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./api/bankingApi")>()),
  getCustomerAccounts: vi.fn(),
  getAdminCustomer: vi.fn(),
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
