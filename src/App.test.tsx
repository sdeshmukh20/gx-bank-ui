import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "./App";

afterEach(() => cleanup());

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

describe("GX banking POC", () => {
  it("shows the secure portal landing for anonymous users", () => {
    window.history.replaceState({}, "", "/");
    render(<App />);
    expect(screen.getByRole("heading", { name: "Choose your banking portal" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Sign in to Customer portal" })).toBeVisible();
  });
});
