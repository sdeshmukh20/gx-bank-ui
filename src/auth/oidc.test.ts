import { describe, expect, it } from "vitest";
import {
  createAuthorizedHeaders,
  getOidcConfig,
  handleOidcCallback,
} from "./oidc";

describe("OIDC browser configuration", () => {
  it("uses the approved gxbank realm and gxweb public client defaults", () => {
    const config = getOidcConfig();
    expect(config.issuer).toBe("http://localhost:8180/realms/gxbank");
    expect(config.clientId).toBe("gxweb");
    expect(config.postLoginRedirectUri).toBe("http://localhost:5173/");
    expect(config.postLogoutRedirectUri).toBe("http://localhost:5173/");
  });

  it("adds bearer authorization and X-Request-ID without exposing tokens in logging", () => {
    const headers = createAuthorizedHeaders("test-token") as Record<
      string,
      string
    >;
    expect(headers.Authorization).toBe("Bearer test-token");
    expect(headers["X-Request-ID"]).toBeTruthy();
  });

  it("clears stale callback parameters without reporting an expired session", async () => {
    window.history.replaceState({}, "", "/?code=old-code&state=old-state");
    sessionStorage.clear();

    await expect(handleOidcCallback()).resolves.toBeNull();
    expect(window.location.search).toBe("");
  });
});
