import "./App.css";
import { FormEvent, useEffect, useState } from "react";
import { useDashboardMessage } from "./hooks/useDashboardMessage";
import { useOidcAuth } from "./hooks/useOidcAuth";
import { getBankingRole, type BankingRole } from "./auth/roles";
import {
  addBeneficiary,
  BankingApiError,
  createAccount,
  getCustomerAccounts,
  getCustomerBeneficiaries,
} from "./api/bankingApi";
import type { Account, Beneficiary } from "./api/generated/models";

function ApiErrorBanner({ error }: { error: BankingApiError | null }) {
  if (!error) return null;
  const copy: Record<BankingApiError["status"], string> = {
    unauthenticated:
      "Authentication failed. The backend could not validate the signed-in session.",
    forbidden: "You do not have permission to access this resource.",
    missing: "The requested resource could not be found.",
    conflict: "The request conflicts with existing banking data.",
    validation: "Please review the highlighted field and try again.",
    server: "The banking service could not complete the request.",
    unavailable: "The banking service is currently unavailable.",
  };
  const missingCopy =
    error.reason && error.field
      ? error.reason
      : error.status === "missing" && error.field === "customerSubjectId"
        ? "Registered customer not found. Check the subject ID and try again."
        : copy[error.status];
  return (
    <div className="error-banner" role="alert">
      <p>{missingCopy}</p>
      {error.status === "conflict" && error.code && (
        <span>Code: {error.code}</span>
      )}
      {error.requestId && error.status !== "unauthenticated" && (
        <span>Support request ID: {error.requestId}</span>
      )}
    </div>
  );
}

function App() {
  const dashboard = useDashboardMessage();
  const auth = useOidcAuth();
  const [route, setRoute] = useState(window.location.pathname);
  const accessToken =
    auth.status === "authenticated" ? (auth.token?.accessToken ?? null) : null;
  const role: BankingRole = accessToken ? getBankingRole(accessToken) : null;

  useEffect(() => {
    const update = () => setRoute(window.location.pathname);
    window.addEventListener("popstate", update);
    return () => window.removeEventListener("popstate", update);
  }, []);
  function navigate(path: string) {
    window.history.pushState({}, "", path);
    setRoute(path);
  }

  const validRoutes =
    role === "ADMIN"
      ? ["/", "/accounts"]
      : role === "CUSTOMER"
        ? ["/", "/accounts", "/beneficiaries/add", "/beneficiaries"]
        : ["/"];
  if (!validRoutes.includes(route))
    return (
      <main className="dashboard-shell">
        <section className="dashboard-card">
          <div className="brand-mark">GX</div>
          <div className="dashboard-content">
            <p className="eyebrow">GX Bank</p>
            <h1>Page not found</h1>
            <button onClick={() => navigate("/")}>Return to dashboard</button>
          </div>
        </section>
      </main>
    );

  return (
    <main
      className={role ? "bank-shell" : "dashboard-shell"}
      data-role={role ?? "anonymous"}
    >
      {role ? (
        <BankingApp
          role={role}
          route={route}
          accessToken={accessToken!}
          navigate={navigate}
          logout={auth.logout}
        />
      ) : (
        <section className="dashboard-card" aria-live="polite">
          <div className="brand-mark">GX</div>
          <div className="dashboard-content">
            <p className="eyebrow">GX Bank</p>

            {dashboard.status === "loading" && (
              <div className="loading-state" role="status">
                <span className="loading-dot" />
                Loading dashboard message…
              </div>
            )}
            {dashboard.status === "success" && <h1>{dashboard.message}</h1>}
            {dashboard.status === "unavailable" && (
              <div className="unavailable-state" role="alert">
                <h1>GX Bank service unavailable</h1>
                <p>We could not load the dashboard message.</p>
                {dashboard.requestId && (
                  <p>Support request ID: {dashboard.requestId}</p>
                )}
              </div>
            )}
            <div className="auth-panel">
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
                  <button onClick={() => void auth.login()}>Sign in</button>
                  <button
                    className="auth-secondary"
                    onClick={() => void auth.register()}
                  >
                    Register
                  </button>
                </>
              )}
              {auth.status === "logout-in-progress" && (
                <p role="status">Signing out…</p>
              )}
            </div>
          </div>
        </section>
      )}
    </main>
  );
}

function BankingApp({
  role,
  route,
  accessToken,
  navigate,
  logout,
}: {
  role: BankingRole;
  route: string;
  accessToken: string;
  navigate: (path: string) => void;
  logout: () => void;
}) {
  return (
    <>
      <aside className="bank-sidebar">
        <div className="bank-logo">
          <span>GX</span>
          <strong>GX Bank</strong>
        </div>
        <nav aria-label="Primary navigation">
          <button
            className={route === "/" ? "active" : ""}
            onClick={() => navigate("/")}
          >
            Dashboard
          </button>
          {role === "CUSTOMER" && (
            <>
              <button
                className={route === "/accounts" ? "active" : ""}
                onClick={() => navigate("/accounts")}
              >
                Accounts
              </button>
              <button
                className={route === "/beneficiaries/add" ? "active" : ""}
                onClick={() => navigate("/beneficiaries/add")}
              >
                Add Beneficiary
              </button>
              <button
                className={route === "/beneficiaries" ? "active" : ""}
                onClick={() => navigate("/beneficiaries")}
              >
                View Beneficiaries
              </button>
            </>
          )}
          {role === "ADMIN" && (
            <button
              className={route === "/accounts" ? "active" : ""}
              onClick={() => navigate("/accounts")}
            >
              Accounts
            </button>
          )}
        </nav>
        <button className="signout" onClick={logout}>
          Sign out
        </button>
      </aside>
      <section className="bank-main">
        {route === "/" && (
          <Dashboard
            role={role}
            accessToken={accessToken}
            navigate={navigate}
          />
        )}
        {route === "/accounts" && (
          <Accounts role={role} accessToken={accessToken} />
        )}
        {route === "/beneficiaries/add" && role === "CUSTOMER" && (
          <AddBeneficiary accessToken={accessToken} />
        )}
        {route === "/beneficiaries" && role === "CUSTOMER" && (
          <ViewBeneficiaries accessToken={accessToken} />
        )}
      </section>
    </>
  );
}

function Dashboard({
  role,
  accessToken,
  navigate,
}: {
  role: BankingRole;
  accessToken: string;
  navigate: (path: string) => void;
}) {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [beneficiaries, setBeneficiaries] = useState<Beneficiary[]>([]);
  const [loading, setLoading] = useState(role === "CUSTOMER");
  const [error, setError] = useState<BankingApiError | null>(null);

  useEffect(() => {
    if (role !== "CUSTOMER") return;
    let active = true;
    Promise.all([
      getCustomerAccounts(accessToken).then(setAccounts),
      getCustomerBeneficiaries(accessToken).then(setBeneficiaries),
    ])
      .catch((caught) => {
        if (active)
          setError(
            caught instanceof BankingApiError
              ? caught
              : new BankingApiError("unavailable", 0, null, null, null),
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [role, accessToken]);

  return (
    <div className="page">
      <p className="eyebrow">
        {role === "ADMIN" ? "Administrator" : "Customer"}
      </p>
      <h1>
        {role === "ADMIN" ? "Account administration" : "Your banking dashboard"}
      </h1>
      <ApiErrorBanner error={error} />
      {loading ? (
        <div className="loading-state" role="status">
          Loading…
        </div>
      ) : role === "ADMIN" ? (
        <div className="summary-grid">
          <button
            className="summary-card"
            onClick={() => navigate("/accounts")}
          >
            <strong>Create account</strong>
            <span>Assign an account to a registered customer</span>
          </button>
        </div>
      ) : (
        <div className="summary-grid">
          <button
            className="summary-card"
            onClick={() => navigate("/accounts")}
          >
            <strong>{accounts.length}</strong>
            <span>Accounts</span>
          </button>
          <button
            className="summary-card"
            onClick={() => navigate("/beneficiaries")}
          >
            <strong>{beneficiaries.length}</strong>
            <span>Beneficiaries</span>
          </button>
        </div>
      )}
    </div>
  );
}

function Accounts({
  role,
  accessToken,
}: {
  role: BankingRole;
  accessToken: string;
}) {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [subjectId, setSubjectId] = useState("");
  const [loading, setLoading] = useState(role === "CUSTOMER");
  const [error, setError] = useState<BankingApiError | null>(null);

  useEffect(() => {
    if (role !== "CUSTOMER") return;
    let active = true;
    getCustomerAccounts(accessToken)
      .then((value) => {
        if (active) setAccounts(value);
      })
      .catch((caught) => {
        if (active)
          setError(
            caught instanceof BankingApiError
              ? caught
              : new BankingApiError("unavailable", 0, null, null, null),
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [role, accessToken]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    const trimmedSubjectId = subjectId.trim();
    if (!trimmedSubjectId) {
      setError(new BankingApiError("validation", 422, "ER_422", "customerSubjectId", null, "Registered customer subject ID is required."));
      setLoading(false);
      return;
    }
    try {
      const account = await createAccount(accessToken, subjectId.trim());
      setAccounts((current) => [...current, account]);
      setSubjectId("");
    } catch (caught) {
      setError(
        caught instanceof BankingApiError
          ? caught
          : new BankingApiError("unavailable", 0, null, null, null),
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="page">
      <p className="eyebrow">Accounts</p>
      <h1>{role === "ADMIN" ? "Create customer account" : "Your accounts"}</h1>
      <ApiErrorBanner error={error} />
      {role === "ADMIN" ? (
        <form className="bank-form" onSubmit={submit}>
          <label>
            Registered customer subject ID
            <input
              id="customerSubjectId"
              required
              className={error?.field === "customerSubjectId" ? "field-invalid" : undefined}
              aria-invalid={error?.field === "customerSubjectId"}
              aria-describedby={error?.field === "customerSubjectId" ? "customerSubjectId-error" : undefined}
              value={subjectId}
              onChange={(event) => setSubjectId(event.target.value)}
            />
            {error?.field === "customerSubjectId" && error.reason && (
              <span id="customerSubjectId-error" className="field-error">{error.reason}</span>
            )}
          </label>
          <p className="fixed-policy">
            Currency: INR · Opening balance: 10000 · Status: ACTIVE
          </p>
          <button type="submit" disabled={loading || !subjectId.trim()}>
            {loading ? "Creating…" : "Create account"}
          </button>
        </form>
      ) : loading ? (
        <div className="loading-state" role="status">
          Loading accounts…
        </div>
      ) : null}
      <div className="record-grid">
        {accounts.map((account) => (
          <article className="record-card" key={account.accountNumber}>
            <strong>{account.accountNumber}</strong>
            <dl>
              <div>
                <dt>Currency</dt>
                <dd>{account.currency}</dd>
              </div>
              <div>
                <dt>Balance</dt>
                <dd>{account.balance.toLocaleString("en-IN")}</dd>
              </div>
              <div>
                <dt>Status</dt>
                <dd>{account.status}</dd>
              </div>
            </dl>
          </article>
        ))}
      </div>
    </div>
  );
}

function AddBeneficiary({ accessToken }: { accessToken: string }) {
  const [form, setForm] = useState({
    beneficiaryName: "",
    accountHolderName: "",
    accountNumber: "",
    ifsc: "",
    nickname: "",
  });
  const [error, setError] = useState<BankingApiError | null>(null);
  const [success, setSuccess] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSuccess(false);
    if (!form.beneficiaryName.trim()) {
      setError(new BankingApiError("validation", 422, "ER_422", "beneficiaryName", null, "Beneficiary name is required."));
      return;
    }
    if (!form.accountHolderName.trim()) {
      setError(new BankingApiError("validation", 422, "ER_422", "accountHolderName", null, "Account holder name is required."));
      return;
    }
    if (!/^\d{12}$/.test(form.accountNumber)) {
      setError(new BankingApiError("validation", 422, "ER_422", "accountNumber", null, "Account number must contain exactly 12 digits."));
      return;
    }
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(form.ifsc) || !form.ifsc.startsWith("GXBK")) {
      setError(new BankingApiError("validation", 422, "ER_422", "ifsc", null, "IFSC must use GX Bank format: 4 letters, 0, then 6 letters or digits."));
      return;
    }
    if (!form.nickname.trim()) {
      setError(new BankingApiError("validation", 422, "ER_422", "nickname", null, "Nickname is required."));
      return;
    }
    setSubmitting(true);
    try {
      await addBeneficiary(accessToken, form);
      setSuccess(true);
      setForm({
        beneficiaryName: "",
        accountHolderName: "",
        accountNumber: "",
        ifsc: "",
        nickname: "",
      });
    } catch (caught) {
      setError(
        caught instanceof BankingApiError
          ? caught
          : new BankingApiError("unavailable", 0, null, null, null),
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="page">
      <p className="eyebrow">Beneficiaries</p>
      <h1>Add beneficiary</h1>
      <ApiErrorBanner error={error} />
      {success && (
        <p className="success-message" role="status">
          Beneficiary added.
        </p>
      )}
      <form className="bank-form" onSubmit={submit}>
        {(
          [
            ["beneficiaryName", "Beneficiary name"],
            ["accountHolderName", "Account holder name"],
            ["accountNumber", "Account number"],
            ["ifsc", "IFSC"],
            ["nickname", "Nickname"],
          ] as const
        ).map(([key, label]) => (
          <label key={key}>
            {label}
            <input
              id={key}
              required
              value={form[key]}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  [key]: event.target.value,
                }))
              }
              inputMode={key === "accountNumber" ? "numeric" : "text"}
              className={error?.field === key ? "field-invalid" : undefined}
              aria-invalid={error?.field === key}
              aria-describedby={error?.field === key ? `${key}-error` : undefined}
            />
            {error?.field === key && error.reason && (
              <span id={`${key}-error`} className="field-error">{error.reason}</span>
            )}
          </label>
        ))}
        <button type="submit" disabled={submitting}>
          {submitting ? "Adding…" : "Add beneficiary"}
        </button>
      </form>
    </div>
  );
}

function ViewBeneficiaries({ accessToken }: { accessToken: string }) {
  const [beneficiaries, setBeneficiaries] = useState<Beneficiary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<BankingApiError | null>(null);

  useEffect(() => {
    let active = true;
    getCustomerBeneficiaries(accessToken)
      .then((value) => {
        if (active) setBeneficiaries(value);
      })
      .catch((caught) => {
        if (active)
          setError(
            caught instanceof BankingApiError
              ? caught
              : new BankingApiError("unavailable", 0, null, null, null),
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [accessToken]);

  return (
    <div className="page">
      <p className="eyebrow">Beneficiaries</p>
      <h1>View beneficiaries</h1>
      <ApiErrorBanner error={error} />
      {loading ? (
        <div className="loading-state" role="status">
          Loading beneficiaries…
        </div>
      ) : (
        <div className="record-grid">
          {beneficiaries.map((beneficiary) => (
            <article
              className="record-card"
              key={`${beneficiary.accountNumber}-${beneficiary.nickname}`}
            >
              <strong>{beneficiary.nickname}</strong>
              <dl>
                <div>
                  <dt>Beneficiary</dt>
                  <dd>{beneficiary.beneficiaryName}</dd>
                </div>
                <div>
                  <dt>Account holder</dt>
                  <dd>{beneficiary.accountHolderName}</dd>
                </div>
                <div>
                  <dt>Account number</dt>
                  <dd>{beneficiary.accountNumber}</dd>
                </div>
                <div>
                  <dt>IFSC</dt>
                  <dd>{beneficiary.ifsc}</dd>
                </div>
              </dl>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export default App;
