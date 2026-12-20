export type BankingRole = "ADMIN" | "CUSTOMER" | null;

function decodePayload(accessToken: string): Record<string, unknown> | null {
  try {
    const segment = accessToken.split(".")[1];
    if (!segment) return null;
    const normalized = segment.replace(/-/g, "+").replace(/_/g, "/");
    const payload = JSON.parse(
      atob(normalized + "=".repeat((4 - (normalized.length % 4)) % 4)),
    ) as Record<string, unknown>;
    return payload;
  } catch {
    return null;
  }
}

function roleNames(payload: Record<string, unknown>): unknown[] {
  const names: unknown[] = [];
  const realmAccess = payload.realm_access;
  if (realmAccess && typeof realmAccess === "object") {
    const realmRoles = (realmAccess as { roles?: unknown }).roles;
    if (Array.isArray(realmRoles)) names.push(...realmRoles);
  }
  const topLevelRoles = payload.roles;
  if (Array.isArray(topLevelRoles)) names.push(...topLevelRoles);
  return names;
}

export function getBankingRole(accessToken: string): BankingRole {
  const payload = decodePayload(accessToken);
  if (!payload) return null;
  const roles = roleNames(payload);
  const hasAdmin = roles.includes("ADMIN") || roles.includes("admin");
  const hasCustomer = roles.includes("CUSTOMER") || roles.includes("customer");
  if (hasAdmin && !hasCustomer) return "ADMIN";
  if (hasCustomer && !hasAdmin) return "CUSTOMER";
  return null;
}

export function getBankingUsername(accessToken: string): string {
  const payload = decodePayload(accessToken);
  if (!payload) return "GX user";
  const preferred = payload.preferred_username;
  return typeof preferred === "string" && preferred.trim()
    ? preferred
    : "GX user";
}
