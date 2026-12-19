import { cleanup, render, screen } from "@testing-library/react";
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

import { useDashboardMessage } from "./hooks/useDashboardMessage";

const mockedHook = vi.mocked(useDashboardMessage);

describe("GX public dashboard", () => {
  it("shows a loading state while pending", () => {
    mockedHook.mockReturnValue({ status: "loading", message: null, requestId: null });
    render(<App />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading dashboard message…");
  });

  it("renders the exact dashboard message", () => {
    mockedHook.mockReturnValue({ status: "success", message: "Hello, this is GX Bank", requestId: "req-123" });
    render(<App />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Hello, this is GX Bank");
  });

  it("shows unavailable state and preserves the support request ID", () => {
    mockedHook.mockReturnValue({ status: "unavailable", message: null, requestId: "req-503" });
    render(<App />);
    expect(screen.getByRole("alert")).toHaveTextContent("GX Bank service unavailable");
    expect(screen.getByText("Support request ID: req-503")).toBeInTheDocument();
  });

  it("shows anonymous sign-in and registration controls", () => {
    mockedHook.mockReturnValue({ status: "success", message: "Hello, this is GX Bank", requestId: null });
    render(<App />);
    expect(screen.getByRole("button", { name: "Sign in" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Register" })).toBeVisible();
  });
});
