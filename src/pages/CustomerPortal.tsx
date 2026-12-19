import { useEffect, useState } from "react";
import { fetchCustomerDashboard, type CustomerDashboard, type MockApiMode } from "../api/mockBankingApi";

export function CustomerPortal({ username }: { username: string }) {
  const [mode, setMode] = useState<MockApiMode>("success");
  const [data, setData] = useState<CustomerDashboard | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setData(null);
    setError(null);
    void fetchCustomerDashboard(username, mode)
      .then((next) => { if (active) setData(next); })
      .catch((caught: unknown) => { if (active) setError(caught instanceof Error ? caught.message : "Unable to load customer data."); });
    return () => { active = false; };
  }, [mode, username]);

  return (
    <>
      <div className="page-heading">
        <div><p className="eyebrow">Customer portal</p><h1>Welcome, {username}</h1></div>
        <div className="state-picker" aria-label="Mock API state">
          {(["success", "loading", "empty", "error"] as MockApiMode[]).map((option) => (
            <button key={option} type="button" className={mode === option ? "active" : ""} onClick={() => setMode(option)}>{option}</button>
          ))}
        </div>
      </div>
      {mode === "loading" && <div className="state-card" role="status"><span className="spinner" />Loading accounts and transactions…</div>}
      {error && <div className="state-card state-error" role="alert"><h2>Something went wrong</h2><p>{error}</p><button type="button" onClick={() => setMode("success")}>Try again</button></div>}
      {data && data.accounts.length === 0 && <div className="state-card" role="status"><h2>No accounts yet</h2><p>Your mock portfolio is ready for its first account.</p></div>}
      {data && data.accounts.length > 0 && (
        <>
          <section className="account-grid" aria-label="Accounts">
            {data.accounts.map((account) => (
              <article className="account-card" key={account.id}>
                <div><p>{account.name}</p><span className="status-pill">{account.status}</span></div>
                <h2>{account.currency === "USD" ? "$" : ""}{account.balance.toLocaleString(undefined, { minimumFractionDigits: 2 })}</h2>
                <p className="account-number">{account.maskedNumber}</p>
              </article>
            ))}
          </section>
          <section className="panel">
            <div className="panel-heading"><h2>Recent activity</h2><button type="button" className="text-button">View all</button></div>
            <div className="transaction-list">
              {data.transactions.map((transaction) => (
                <div className="transaction-row" key={transaction.id}><div><strong>{transaction.description}</strong><span>{transaction.date}</span></div><strong className={transaction.type === "credit" ? "credit" : "debit"}>{transaction.amount >= 0 ? "+" : "−"}${Math.abs(transaction.amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}</strong></div>
              ))}
            </div>
          </section>
          <section className="dashboard-summary" aria-label="Balance summary">
            <article><p>Total balance</p><h2>${data.totalBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}</h2><span>Across {data.accounts.length} accounts</span></article>
            <div className="quick-actions"><button type="button" disabled>Transfer funds</button><button type="button" disabled>Beneficiaries</button></div>
          </section>
        </>
      )}
    </>
  );
}
