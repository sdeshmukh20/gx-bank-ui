import { useEffect, useState } from "react";
import { fetchCustomerAccount, fetchCustomerDashboard, type AccountSummary, type MockApiMode } from "../api/mockBankingApi";

function formatMoney(value: number, currency = "USD") {
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(value);
}

export function CustomerAccounts({ navigate }: { navigate: (path: string) => void }) {
  const [mode, setMode] = useState<MockApiMode>("success");
  const [accounts, setAccounts] = useState<AccountSummary[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setAccounts([]);
    setError(null);
    void fetchCustomerDashboard("GX Account", mode)
      .then((data) => { if (active) setAccounts(data.accounts); })
      .catch((caught: unknown) => { if (active) setError(caught instanceof Error ? caught.message : "Unable to load accounts."); });
    return () => { active = false; };
  }, [mode]);

  return (
    <>
      <div className="page-heading">
        <div><p className="eyebrow">Customer portal</p><h1>Accounts</h1></div>
        <div className="state-picker" aria-label="Mock API state">
          {(["success", "loading", "empty", "error"] as MockApiMode[]).map((option) => (
            <button key={option} type="button" className={mode === option ? "active" : ""} onClick={() => setMode(option)}>{option}</button>
          ))}
        </div>
      </div>
      {mode === "loading" && <div className="state-card" role="status"><span className="spinner" />Loading accounts…</div>}
      {error && <div className="state-card state-error" role="alert"><h2>Accounts unavailable</h2><p>{error}</p><button type="button" onClick={() => setMode("success")}>Try again</button></div>}
      {mode === "success" && accounts.length === 0 && <div className="state-card"><h2>No accounts</h2><p>No customer accounts are available.</p></div>}
      {mode === "success" && accounts.length > 0 && (
        <section className="account-grid" aria-label="Customer accounts">
          {accounts.map((account) => (
            <article className="account-card account-card-clickable" key={account.id}>
              <button type="button" onClick={() => navigate(`/customer/accounts/${account.id}`)} aria-label={`View ${account.name}`}>
                <div><p>{account.name}</p><span className="status-pill">{account.status}</span></div>
                <h2>{formatMoney(account.balance, account.currency)}</h2>
                <p className="account-number">Available: {formatMoney(account.availableBalance, account.currency)} · {account.maskedNumber}</p>
              </button>
            </article>
          ))}
        </section>
      )}
    </>
  );
}

export function CustomerAccountDetail({ accountId, navigate }: { accountId: string; navigate: (path: string) => void }) {
  const [detail, setDetail] = useState<Awaited<ReturnType<typeof fetchCustomerAccount>> | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setDetail(null);
    setError(null);
    void fetchCustomerAccount(accountId)
      .then((data) => { if (active) setDetail(data); })
      .catch((caught: unknown) => { if (active) setError(caught instanceof Error ? caught.message : "Unable to load account."); });
    return () => { active = false; };
  }, [accountId]);

  return (
    <>
      <div className="page-heading">
        <div><p className="eyebrow">Account details</p><h1>{detail?.account.name ?? "Account"}</h1></div>
        <button type="button" className="secondary-button" onClick={() => navigate("/customer/accounts")}>Back to accounts</button>
      </div>
      {error && <div className="state-card state-error" role="alert"><h2>Account unavailable</h2><p>{error}</p></div>}
      {detail && (
        <>
          <section className="detail-grid">
            <article className="balance-card"><p>Current balance</p><h2>{formatMoney(detail.account.balance, detail.account.currency)}</h2><span>{detail.account.maskedNumber}</span></article>
            <article className="balance-card"><p>Available balance</p><h2>{formatMoney(detail.account.availableBalance, detail.account.currency)}</h2><span>{detail.account.type} · {detail.account.status}</span></article>
          </section>
          <section className="panel">
            <div className="panel-heading"><h2>Account transactions</h2></div>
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
