import { useEffect, useState } from "react";
import { fetchAdminAccount, fetchAdminDashboard, type AdminAccount, type MockApiMode } from "../api/mockBankingApi";

function formatMoney(value: number, currency = "USD") {
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(value);
}

export function AdminAccounts({ navigate }: { navigate: (path: string) => void }) {
  const [mode, setMode] = useState<MockApiMode>("success");
  const [accounts, setAccounts] = useState<AdminAccount[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setAccounts([]);
    setError(null);
    void fetchAdminDashboard(mode)
      .then((data) => { if (active) setAccounts(data.accounts); })
      .catch((caught: unknown) => { if (active) setError(caught instanceof Error ? caught.message : "Unable to load accounts."); });
    return () => { active = false; };
  }, [mode]);

  return (
    <>
      <div className="page-heading">
        <div><p className="eyebrow">Administration</p><h1>Accounts</h1></div>
        <div className="state-picker" aria-label="Mock API state">
          {(["success", "loading", "empty", "error"] as MockApiMode[]).map((option) => (
            <button key={option} type="button" className={mode === option ? "active" : ""} onClick={() => setMode(option)}>{option}</button>
          ))}
        </div>
      </div>
      {mode === "loading" && <div className="state-card" role="status"><span className="spinner" />Loading accounts…</div>}
      {error && <div className="state-card state-error" role="alert"><h2>Accounts unavailable</h2><p>{error}</p></div>}
      {mode === "success" && accounts.length === 0 && <div className="state-card"><h2>No accounts</h2><p>No account records are available.</p></div>}
      {mode === "success" && accounts.length > 0 && (
        <section className="panel">
          <div className="panel-heading"><h2>Account records</h2><span>{accounts.length} accounts</span></div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Account</th><th>Customer</th><th>Type</th><th>Status</th><th>Balance</th></tr></thead>
              <tbody>
                {accounts.map((account) => (
                  <tr key={account.id}>
                    <td><button type="button" className="table-link" onClick={() => navigate(`/admin/accounts/${account.id}`)}>{account.name}</button><span>{account.maskedNumber}</span></td>
                    <td><strong>{account.customerName}</strong><span>{account.customerId}</span></td>
                    <td>{account.type}</td>
                    <td><span className={`status-pill ${account.status}`}>{account.status}</span></td>
                    <td>{formatMoney(account.balance, account.currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}

export function AdminAccountDetail({ accountId, navigate }: { accountId: string; navigate: (path: string) => void }) {
  const [detail, setDetail] = useState<Awaited<ReturnType<typeof fetchAdminAccount>> | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setDetail(null);
    setError(null);
    void fetchAdminAccount(accountId)
      .then((data) => { if (active) setDetail(data); })
      .catch((caught: unknown) => { if (active) setError(caught instanceof Error ? caught.message : "Unable to load account."); });
    return () => { active = false; };
  }, [accountId]);

  return (
    <>
      <div className="page-heading">
        <div><p className="eyebrow">Account detail</p><h1>{detail?.account.name ?? "Account"}</h1></div>
        <button type="button" className="secondary-button" onClick={() => navigate("/admin/accounts")}>Back to accounts</button>
      </div>
      {error && <div className="state-card state-error" role="alert"><h2>Account unavailable</h2><p>{error}</p></div>}
      {detail && (
        <>
          <section className="detail-grid">
            <article className="balance-card"><p>Account balance</p><h2>{formatMoney(detail.account.balance, detail.account.currency)}</h2><span>{detail.account.maskedNumber}</span></article>
            <article className="balance-card"><p>Customer</p><h2>{detail.account.customerName}</h2><span>{detail.account.customerId}</span></article>
          </section>
          <section className="panel">
            <div className="panel-heading"><h2>Recent account activity</h2><span className={`status-pill ${detail.account.status}`}>{detail.account.status}</span></div>
            <div className="transaction-list">
              {detail.transactions.map((transaction) => (
                <div className="transaction-row" key={transaction.id}><div><strong>{transaction.description}</strong><span>{transaction.date} · {transaction.status}</span></div><strong className={transaction.type === "credit" ? "credit" : "debit"}>{transaction.amount >= 0 ? "+" : "−"}{formatMoney(Math.abs(transaction.amount))}</strong></div>
              ))}
            </div>
          </section>
        </>
      )}
    </>
  );
}
