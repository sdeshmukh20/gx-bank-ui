import "./App.css";
import { useEffect, useState } from "react";
import { getAuthenticatedUsername, getBankRole } from "./auth/claims";
import { useOidcAuth } from "./hooks/useOidcAuth";
import { AdminPortal } from "./pages/AdminPortal";
import { CustomerPortal } from "./pages/CustomerPortal";
import { CustomerAccounts, CustomerAccountDetail } from "./pages/CustomerAccounts";
import { AdminAccounts, AdminAccountDetail } from "./pages/AdminAccounts";

function getPath(): string {
  return window.location.pathname.replace(/\/+$/, "") || "/";
}

function App() {
  const auth = useOidcAuth();
  const [path, setPath] = useState(getPath);

  useEffect(() => {
    const update = () => setPath(getPath());
    window.addEventListener("popstate", update);
    return () => window.removeEventListener("popstate", update);
  }, []);

  const navigate = (nextPath: string) => {
    window.history.pushState({}, "", nextPath);
    setPath(nextPath);
  };

  if (auth.status === "authenticating" || auth.status === "logout-in-progress") {
    return (
      <main className="standalone-state">
        <div className="state-card" role="status">
          <span className="spinner" />
          {auth.status === "logout-in-progress"
            ? "Signing out…"
            : "Completing secure sign-in…"}
        </div>
      </main>
    );
  }

  if (auth.status === "anonymous") {
    return (
      <main className="standalone-state">
        <section className="landing-card">
          <div className="landing-brand">
            <span>GX</span>
            <p>Banking POC</p>
          </div>
          <div className="landing-copy">
            <p className="eyebrow">Secure banking</p>
            <h1>Choose your banking portal</h1>
            <p>
              Customer and administration experiences are available behind the
              same Keycloak PKCE sign-in.
            </p>
            {auth.error && (
              <p className="auth-error" role="alert">
                {auth.error}
              </p>
            )}
            <div className="landing-actions">
              <button
                type="button"
                onClick={() => void auth.login()}
              >
                Sign in to Customer portal
              </button>
              <button
                type="button"
                className="secondary"
                onClick={() => void auth.register()}
              >
                Register
              </button>
            </div>
          </div>
        </section>
      </main>
    );
  }

  const role = auth.token ? getBankRole(auth.token) : "customer";
  const username = auth.token
    ? getAuthenticatedUsername(auth.token)
    : "GX account";

  const customerAccountMatch = path.match(/^\/customer\/accounts\/([^/]+)$/);
  const adminAccountMatch = path.match(/^\/admin\/accounts\/([^/]+)$/);
  const isSupportedRoute =
    path === "/" ||
    path === "/customer" || path === "/customer/dashboard" || path === "/customer/accounts" || !!customerAccountMatch ||
    path === "/admin" || path === "/admin/dashboard" || path === "/admin/accounts" || !!adminAccountMatch;

  if (!isSupportedRoute) {
    return (
      <main className="standalone-state">
        <section className="state-card">
          <p className="eyebrow">GX Bank</p>
          <h1>Page not found</h1>
          <button type="button" onClick={() => navigate("/")}>
            Return to portal
          </button>
        </section>
      </main>
    );
  }

  if (path === "/admin" && role !== "admin") {
    return (
      <main className="standalone-state">
        <section className="state-card state-error" role="alert">
          <p className="eyebrow">Role restricted</p>
          <h1>Administration access is not available</h1>
          <p>
            Signed in as {username}. This account does not have the admin role.
          </p>
          <button type="button" onClick={() => navigate("/customer")}>
            Go to customer portal
          </button>
        </section>
      </main>
    );
  }

  if (path === "/customer" && role === "admin") {
    return (
      <main className="standalone-state">
        <section className="state-card state-error" role="alert">
          <p className="eyebrow">Admin account</p>
          <h1>Use the administration portal</h1>
          <p>
            Signed in as {username}. Admin accounts are directed to
            administration tools.
          </p>
          <button type="button" onClick={() => navigate("/admin")}>
            Go to admin portal
          </button>
        </section>
      </main>
    );
  }

  if ((path === "/admin" || path === "/admin/dashboard" || path === "/admin/accounts" || adminAccountMatch) && role !== "admin") {
    return (
      <main className="standalone-state">
        <section className="state-card state-error" role="alert">
          <p className="eyebrow">Role restricted</p>
          <h1>Administration access is not available</h1>
          <p>
            Signed in as {username}. This account does not have the admin role.
          </p>
          <button type="button" onClick={() => navigate("/customer")}>
            Go to customer portal
          </button>
        </section>
      </main>
    );
  }

  if ((path === "/customer" || path === "/customer/dashboard" || path === "/customer/accounts" || customerAccountMatch) && role === "admin") {
    return (
      <main className="standalone-state">
        <section className="state-card state-error" role="alert">
          <p className="eyebrow">Admin account</p>
          <h1>Use the administration portal</h1>
          <p>
            Signed in as {username}. Admin accounts are directed to
            administration tools.
          </p>
          <button type="button" onClick={() => navigate("/admin")}>
            Go to admin portal
          </button>
        </section>
      </main>
    );
  }

  const activePortal =
    path.startsWith("/admin") || (path === "/" && role === "admin")
      ? "admin"
      : "customer";

  return (
    <main className="bank-shell">
      <aside className="sidebar">
        <button
          type="button"
          className="brand"
          onClick={() => navigate("/")}
          aria-label="GX Bank home"
        >
          <span>GX</span>
          <strong>GX Bank</strong>
        </button>
        <nav aria-label="Primary navigation">
          {role === "customer" ? (
            <>
              <button type="button" className={path.includes("/customer/dashboard") || path === "/customer" || path === "/" ? "active" : ""} onClick={() => navigate("/customer/dashboard")}>Dashboard</button>
              <button type="button" className={path.startsWith("/customer/accounts") ? "active" : ""} onClick={() => navigate("/customer/accounts")}>Accounts</button>
            </>
          ) : (
            <>
              <button type="button" className={path.includes("/admin/dashboard") || path === "/admin" ? "active" : ""} onClick={() => navigate("/admin/dashboard")}>Dashboard</button>
              <button type="button" className={path.startsWith("/admin/accounts") ? "active" : ""} onClick={() => navigate("/admin/accounts")}>Accounts</button>
            </>
          )}
        </nav>
        <div className="account-menu">
          <div className="avatar" aria-hidden="true">
            {username.slice(0, 1).toUpperCase()}
          </div>
          <div>
            <strong>{username}</strong>
            <span>{role}</span>
          </div>
          <button type="button" onClick={auth.logout}>
            Sign out
          </button>
        </div>
      </aside>
      <section className="bank-content">
        {activePortal === "admin" ? (
          adminAccountMatch ? <AdminAccountDetail accountId={adminAccountMatch[1]} navigate={navigate} /> :
          path === "/admin/accounts" ? <AdminAccounts navigate={navigate} /> : <AdminPortal navigate={navigate} />
        ) : (
          customerAccountMatch ? <CustomerAccountDetail accountId={customerAccountMatch[1]} navigate={navigate} /> :
          path === "/customer/accounts" ? <CustomerAccounts navigate={navigate} /> : <CustomerPortal username={username} />
        )}
      </section>
    </main>
  );
}

export default App;
