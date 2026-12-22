export interface OidcConfig {
  issuer: string;
  clientId: string;
  postLoginRedirectUri: string;
  postLogoutRedirectUri: string;
}

export interface StoredToken {
  accessToken: string;
  idToken: string | null;
  expiresAt: number;
}

export interface PkceSession {
  verifier: string;
  state: string;
  redirectUri: string;
}

const PKCE_KEY = "gx.pkce";
const TOKEN_KEY = "gx.oidc.tokens";

export function getOidcConfig(): OidcConfig {
  return {
    issuer:
      import.meta.env.VITE_KEYCLOAK_ISSUER ??
      "http://localhost:8180/realms/gxbank",
    clientId: import.meta.env.VITE_KEYCLOAK_CLIENT_ID ?? "gxweb",
    postLoginRedirectUri:
      import.meta.env.VITE_POST_LOGIN_REDIRECT_URI ?? "http://localhost:5173/",
    postLogoutRedirectUri:
      import.meta.env.VITE_POST_LOGOUT_REDIRECT_URI ?? "http://localhost:5173/",
  };
}

function randomString(bytes = 32): string {
  const values = crypto.getRandomValues(new Uint8Array(bytes));
  return Array.from(values, (value) =>
    value.toString(16).padStart(2, "0"),
  ).join("");
}

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = "";
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

async function sha256(value: string): Promise<Uint8Array> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return new Uint8Array(digest);
}

export async function startLogin(
  issuer = getOidcConfig().issuer,
): Promise<void> {
  const config = getOidcConfig();
  const verifier = randomString(32);
  const challenge = base64UrlEncode(await sha256(verifier));
  const state = randomString(16);
  const redirectUri = config.postLoginRedirectUri;
  sessionStorage.setItem(
    PKCE_KEY,
    JSON.stringify({ verifier, state, redirectUri } satisfies PkceSession),
  );

  const url = new URL(`${issuer}/protocol/openid-connect/auth`);
  url.search = new URLSearchParams({
    client_id: config.clientId,
    response_type: "code",
    scope: "openid profile",
    redirect_uri: redirectUri,
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
    prompt: "login",
    max_age: "0",
  }).toString();
  window.location.assign(url.toString());
}

export async function startRegistration(
  issuer = getOidcConfig().issuer,
): Promise<void> {
  const config = getOidcConfig();
  const verifier = randomString(32);
  const challenge = base64UrlEncode(await sha256(verifier));
  const state = randomString(16);
  const redirectUri = config.postLoginRedirectUri;
  sessionStorage.setItem(
    PKCE_KEY,
    JSON.stringify({ verifier, state, redirectUri } satisfies PkceSession),
  );

  const url = new URL(`${issuer}/protocol/openid-connect/registrations`);
  url.search = new URLSearchParams({
    client_id: config.clientId,
    response_type: "code",
    scope: "openid profile",
    redirect_uri: redirectUri,
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
    prompt: "login",
    max_age: "0",
  }).toString();
  window.location.assign(url.toString());
}

export async function handleOidcCallback(): Promise<StoredToken | null> {
  const params = new URL(window.location.href).searchParams;
  const code = params.get("code");
  const returnedState = params.get("state");
  const oidcError = params.get("error");

  if (!code && !oidcError) return getStoredToken();
  if (oidcError) throw new Error("Identity sign-in could not be completed.");

  const config = getOidcConfig();
  const rawSession = sessionStorage.getItem(PKCE_KEY);
  if (!rawSession) {
    window.history.replaceState({}, document.title, "/");
    return getStoredToken();
  }
  const pkce = JSON.parse(rawSession) as PkceSession;
  if (!returnedState || returnedState !== pkce.state)
    throw new Error("Identity sign-in could not be verified.");

  const body = new URLSearchParams({
    grant_type: "authorization_code",
    client_id: config.clientId,
    code: code ?? "",
    redirect_uri: pkce.redirectUri,
    code_verifier: pkce.verifier,
  });

  const response = await fetch(
    `${config.issuer}/protocol/openid-connect/token`,
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    },
  );
  if (!response.ok) throw new Error("Identity sign-in could not be completed.");

  const payload = (await response.json()) as {
    access_token?: string;
    id_token?: string;
    expires_in?: number;
  };
  if (!payload.access_token)
    throw new Error("Identity sign-in did not return a valid session.");

  const token: StoredToken = {
    accessToken: payload.access_token,
    idToken: payload.id_token ?? null,
    expiresAt: Date.now() + (payload.expires_in ?? 300) * 1000,
  };
  sessionStorage.setItem(TOKEN_KEY, JSON.stringify(token));
  sessionStorage.removeItem(PKCE_KEY);
  window.history.replaceState({}, document.title, config.postLoginRedirectUri);
  return token;
}

export function getStoredToken(): StoredToken | null {
  const raw = sessionStorage.getItem(TOKEN_KEY);
  if (!raw) return null;
  try {
    const token = JSON.parse(raw) as StoredToken;
    if (!token.accessToken || token.expiresAt <= Date.now()) {
      sessionStorage.removeItem(TOKEN_KEY);
      return null;
    }
    return token;
  } catch {
    sessionStorage.removeItem(TOKEN_KEY);
    return null;
  }
}

export function clearStoredToken(): void {
  sessionStorage.removeItem(TOKEN_KEY);
}

export function startLogout(): void {
  const config = getOidcConfig();
  const token = getStoredToken();
  clearStoredToken();
  sessionStorage.removeItem(PKCE_KEY);

  const logoutRedirectUri = `${window.location.origin}/`;

  const url = new URL(`${config.issuer}/protocol/openid-connect/logout`);
  url.search = new URLSearchParams({
    client_id: config.clientId,
    post_logout_redirect_uri: logoutRedirectUri,
    ...(token?.idToken ? { id_token_hint: token.idToken } : {}),
  }).toString();
  window.location.assign(url.toString());
}

export function createAuthorizedHeaders(accessToken: string): HeadersInit {
  const requestId =
    typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `gx-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  return {
    Authorization: `Bearer ${accessToken}`,
    "X-Request-ID": requestId,
    Accept: "application/json",
  };
}
