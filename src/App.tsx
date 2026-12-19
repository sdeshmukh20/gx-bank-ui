import "./App.css";
import { useDashboardMessage } from "./hooks/useDashboardMessage";
import { useOidcAuth } from "./hooks/useOidcAuth";

function App() {
  const { status, message, requestId } = useDashboardMessage();
  const auth = useOidcAuth();

  if (window.location.pathname !== "/") {
    return (
      <main className="dashboard-shell">
        <section className="dashboard-card unknown-route" aria-live="polite">
          <div className="brand-mark" aria-hidden="true">
            GX
          </div>
          <div className="dashboard-content">
            <p className="eyebrow">GX Bank</p>
            <h1>Page not found</h1>
            <a className="auth-link" href="/">
              Return to dashboard
            </a>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="dashboard-shell">
      <section className="dashboard-card" aria-live="polite">
        <div className="brand-mark" aria-hidden="true">
          GX
        </div>
        <div className="dashboard-content">
          <p className="eyebrow">GX Bank</p>

          {status === "loading" && (
            <div className="loading-state" role="status">
              <span className="loading-dot" aria-hidden="true" />
              <span>Loading dashboard message…</span>
            </div>
          )}
          {status === "success" && <h1>{message}</h1>}
          {status === "unavailable" && (
            <div className="unavailable-state" role="alert">
              <h1>GX Bank service unavailable</h1>
              <p>
                We could not load the dashboard message. Please try again
                shortly.
              </p>
              {requestId && (
                <p className="request-id">Support request ID: {requestId}</p>
              )}
            </div>
          )}

          <div className="auth-panel" aria-live="polite">
            {auth.status === "authenticating" && (
              <p role="status">Completing secure sign-in…</p>
            )}
            {auth.status === "anonymous" && (
              <>
                {auth.error && (
                  <p className="auth-error" role="alert">
                    {auth.error}
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => void auth.login()}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  className="auth-secondary"
                  onClick={() => void auth.register()}
                >
                  Register
                </button>
              </>
            )}
            {auth.status === "authenticated" && (
              <>
                <p className="authenticated-state">
                  <span aria-hidden="true">✓</span> Signed in
                </p>
                <button type="button" onClick={auth.logout}>
                  Sign out
                </button>
              </>
            )}
            {auth.status === "logout-in-progress" && (
              <p role="status">Signing out…</p>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}

export default App;
