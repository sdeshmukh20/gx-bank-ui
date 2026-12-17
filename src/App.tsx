import "./App.css";
import { useDashboardMessage } from "./hooks/useDashboardMessage";

function App() {
  const { status, message, requestId } = useDashboardMessage();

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
        </div>
      </section>
    </main>
  );
}

export default App;
