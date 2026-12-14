import { useEffect, useState } from "react";
import { Configuration, DashboardApi } from "./api/generated";

const gatewayBaseUrl =
  import.meta.env.VITE_GATEWAY_BASE_URL ?? "http://localhost:8080";
const dashboardApi = new DashboardApi(new Configuration(), gatewayBaseUrl);

function App() {
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    dashboardApi
      .getDashboardMessage()
      .then((response) => {
        setMessage(response.data.message);
      })
      .catch(() => {
        setError("MESSAGE_SERVICE_UNAVAILABLE");
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  return (
    <main className="dashboard">
      <section className="dashboard-card" aria-live="polite">
        <p className="eyebrow">GX Bank</p>
        {loading && <h1>Loading...</h1>}
        {!loading && message && <h1>{message}</h1>}
        {!loading && error && <h1>{error}</h1>}
      </section>
    </main>
  );
}

export default App;
