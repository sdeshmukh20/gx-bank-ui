import { useEffect, useState } from "react";
import {
  clearStoredToken,
  handleOidcCallback,
  startLogin,
  startLogout,
  startRegistration,
  type StoredToken,
} from "../auth/oidc";

export type AuthStatus = "anonymous" | "authenticating" | "authenticated" | "logout-in-progress";

export function useOidcAuth() {
  const [status, setStatus] = useState<AuthStatus>("authenticating");
  const [token, setToken] = useState<StoredToken | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    handleOidcCallback()
      .then((storedToken) => {
        if (!active) return;
        if (storedToken) {
          setToken(storedToken);
          setStatus("authenticated");
        } else {
          setToken(null);
          setStatus("anonymous");
        }
      })
      .catch((caught: unknown) => {
        if (!active) return;
        clearStoredToken();
        setToken(null);
        setError(caught instanceof Error ? caught.message : "Identity sign-in could not be completed.");
        setStatus("anonymous");
      });

    return () => { active = false; };
  }, []);

  async function login(): Promise<void> {
    setStatus("authenticating");
    setError(null);
    await startLogin();
  }

  async function register(): Promise<void> {
    setStatus("authenticating");
    setError(null);
    await startRegistration();
  }

  function logout(): void {
    setStatus("logout-in-progress");
    setError(null);
    startLogout();
  }

  return { status, token, error, login, register, logout };
}
