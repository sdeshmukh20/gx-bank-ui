import { useEffect, useState } from "react";
import { fetchAdminDashboard, type AdminDashboard, type MockApiMode } from "../api/mockBankingApi";

export function AdminPortal({ navigate }: { navigate: (path: string) => void }) {
  const [mode, setMode] = useState<MockApiMode>("success");
  const [data, setData] = useState<AdminDashboard | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setData(null);
    setError(null);
    void fetchAdminDashboard(mode)
      .then((next) => { if (active) setData(next); })
      .catch((caught: unknown) => { if (active) setError(caught instanceof Error ? caught.message : "Unable to load administration data."); });
    return () => { active = false; };
  }, [mode]);

  return (
    <>
      <div className="page-heading">
        <div><p className="eyebrow">Administration portal</p><h1>Operations overview</h1></div>
        <div className="state-picker" aria-label="Mock API state">
          {(["success", "loading", "empty", "error"] as MockApiMode[]).map((option) => (
            <button key={option} type="button" className={mode === option ? "active" : ""} onClick={() => setMode(option)}>{option}</button>
          ))}
        </div>
      </div>
      {mode === "loading" && <div className="state-card" role="status"><span className="spinner" />Loading operations…</div>}
      {error && <div className="state-card state-error" role="alert"><h2>Operations unavailable</h2><p>{error}</p><button type="button" onClick={() => setMode("success")}>Try again</button></div>}
      {data && data.accounts.length === 0 && <div className="state-card"><h2>No account records</h2><p>There are no account records in this mock dataset.</p></div>}
      {data && data.accounts.length > 0 && (
        <>
          <section className="metric-grid" aria-label="Bank metrics">
            <article><p>Total customers</p><h2>{data.totalCustomers}</h2><span>Mock customer base</span></article>
            <article><p>Total accounts</p><h2>{data.totalAccounts}</h2><span>Across the sample portfolio</span></article>
            <article><p>Total transactions</p><h2>{data.totalTransactions.toLocaleString()}</h2><span>Mock transaction history</span></article>
            <article><p>Total balances</p><h2>${data.totalBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}</h2><span>Across sample accounts</span></article>
          </section>
          <section className="panel">
            <div className="panel-heading"><h2>Accounts overview</h2><button type="button" className="text-button" onClick={() => navigate("/admin/accounts")}>View accounts</button></div>
            <div className="table-wrap">
              <table>
                <thead><tr><th>Account</th><th>Customer</th><th>Status</th><th>Balance</th></tr></thead>
                <tbody>{data.accounts.map((account) => (
                  <tr key={account.id}><td><strong>{account.name}</strong><span>{account.maskedNumber}</span></td><td>{account.customerName}</td><td><span className={`status-pill ${account.status}`}>{account.status}</span></td><td>{account.balance.toLocaleString(undefined, { style: "currency", currency: account.currency })}</td></tr>
                ))}</tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </>
  );
}
