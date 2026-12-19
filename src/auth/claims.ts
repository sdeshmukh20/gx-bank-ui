import type { StoredToken } from "./oidc";

export type BankRole = "customer" | "admin";

function decodePayload(token: StoredToken): Record<string, unknown> {
  const encoded = token.idToken?.split(".")[1] ?? token.accessToken.split(".")[1];
  if (!encoded) return {};
  try {
    const normalized = encoded.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
    return JSON.parse(atob(padded)) as Record<string, unknown>;
  } catch {
    return {};
  }
}

export function getAuthenticatedUsername(token: StoredToken): string {
  const payload = decodePayload(token);
  const candidate = payload.preferred_username ?? payload.name ?? payload.email ?? payload.sub;
  return typeof candidate === "string" && candidate.trim() ? candidate : "GX account";
}

export function getBankRole(token: StoredToken): BankRole {
  const encoded = token.accessToken.split(".")[1];
  if (!encoded) return "customer";
  let payload: Record<string, unknown> = {};
  try {
    const normalized = encoded.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
    payload = JSON.parse(atob(padded)) as Record<string, unknown>;
  } catch {
    return "customer";
  }
  const realmAccess = payload.realm_access;
  const roles = realmAccess && typeof realmAccess === "object" && "roles" in realmAccess
    ? (realmAccess as { roles?: unknown }).roles
    : [];
  if (Array.isArray(roles) && roles.some((role) => typeof role === "string" && role.trim().toUpperCase() === "ADMIN")) return "admin";
  return "customer";
}
