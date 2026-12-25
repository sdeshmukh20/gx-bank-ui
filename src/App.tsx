import { TransactionDirection } from "./components/TransactionDirection";
import "./App.css";
import { FormEvent, useEffect, useRef, useState } from "react";
import { useDashboardMessage } from "./hooks/useDashboardMessage";
import { useOidcAuth } from "./hooks/useOidcAuth";
import {
  getBankingRole,
  getBankingUsername,
  type BankingRole,
} from "./auth/roles";
import {
  addBeneficiary,
  BankingApiError,
  createAccount,
  getCustomerAccounts,
  getCustomerBeneficiaries,
  getPendingUsers,
  getPendingUser,
  assignUserRole,
  getMyProfile,
  listAdminIfscCodes,
  createAdminIfscCode,
  listAdminCustomers,
  getAdminCustomer,
  listPayments,
  createPayment,
  getAdminDashboardSummary,
} from "./api/bankingApi";
import type {
  Account,
  Beneficiary,
  PendingUser,
  MyProfile,
  IfscCode,
  AdminCustomerSummary,
  AdminCustomerDetail,
  Payment,
  AdminDashboardSummary,
} from "./api/generated/models";

function canonicalRoute(path: string): string {
  return path === "/admin-dashboard" ? "/" : path;
}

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
  const [route, setRoute] = useState(() =>
    canonicalRoute(window.location.pathname),
  );
  const accessToken =
    auth.status === "authenticated" ? (auth.token?.accessToken ?? null) : null;
  const role: BankingRole = accessToken ? getBankingRole(accessToken) : null;

  useEffect(() => {
    const update = () => {
      const currentRoute = canonicalRoute(window.location.pathname);
      if (currentRoute !== window.location.pathname)
        window.history.replaceState(window.history.state, "", currentRoute);
      setRoute(currentRoute);
    };
    update();
    window.addEventListener("popstate", update);
    return () => window.removeEventListener("popstate", update);
  }, []);
  function navigate(path: string) {
    const nextRoute = canonicalRoute(path);
    window.history.pushState({}, "", nextRoute);
    setRoute(nextRoute);
  }

  const validRoutes =
    role === "ADMIN"
      ? [
          "/",
          "/accounts",
          "/ifsc-codes",
          "/customers",
          "/pending-users",
          "/profile",
        ]
      : role === "CUSTOMER"
        ? [
            "/",
            "/accounts",
            "/beneficiaries/add",
            "/beneficiaries",
            "/transactions",
            "/profile",
          ]
        : ["/"];
  const routeAllowed =
    validRoutes.includes(route) ||
    (role === "ADMIN" && route.startsWith("/customers/"));
  if (!routeAllowed)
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
      ) : auth.status === "authenticated" && accessToken ? (
        <PendingApproval
          username={getBankingUsername(accessToken)}
          logout={auth.logout}
        />
      ) : auth.status === "authenticating" ? (
        <section className="dashboard-card" aria-live="polite">
          <div className="brand-mark">GX</div>
          <div className="dashboard-content">
            <p className="eyebrow">GX Bank</p>
            <div className="loading-state" role="status">
              <span className="loading-dot" />
              Completing secure sign-in…
            </div>
          </div>
        </section>
      ) : auth.status === "logout-in-progress" ? (
        <section className="dashboard-card" aria-live="polite">
          <div className="brand-mark">GX</div>
          <div className="dashboard-content">
            <p className="eyebrow">GX Bank</p>
            <div className="loading-state" role="status">
              <span className="loading-dot" />
              Signing out…
            </div>
          </div>
        </section>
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
  const accountLabel = role === "ADMIN" ? "Administrator" : "Customer";
  const accountInitial = role === "ADMIN" ? "A" : "C";

  return (
    <>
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
          <button
            type="button"
            className={route === "/" ? "active" : ""}
            aria-current={
              role === "ADMIN" && route === "/" ? "page" : undefined
            }
            onClick={() => navigate("/")}
          >
            Dashboard
          </button>
          {role === "CUSTOMER" && (
            <>
              <button
                type="button"
                className={route === "/accounts" ? "active" : ""}
                onClick={() => navigate("/accounts")}
              >
                Accounts
              </button>
              <button
                type="button"
                className={route === "/beneficiaries/add" ? "active" : ""}
                onClick={() => navigate("/beneficiaries/add")}
              >
                Add Beneficiary
              </button>
              <button
                type="button"
                className={route === "/beneficiaries" ? "active" : ""}
                onClick={() => navigate("/beneficiaries")}
              >
                View Beneficiaries
              </button>
              <button
                type="button"
                className={route === "/transactions" ? "active" : ""}
                onClick={() => navigate("/transactions")}
              >
                View Transactions
              </button>
            </>
          )}
          {role === "ADMIN" && (
            <>
              <button
                type="button"
                className={route === "/accounts" ? "active" : ""}
                aria-current={route === "/accounts" ? "page" : undefined}
                onClick={() => navigate("/accounts")}
              >
                Accounts
              </button>
              <button
                type="button"
                className={route === "/pending-users" ? "active" : ""}
                aria-current={route === "/pending-users" ? "page" : undefined}
                onClick={() => navigate("/pending-users")}
              >
                Pending Requests
              </button>
              <button
                type="button"
                className={route === "/ifsc-codes" ? "active" : ""}
                aria-current={route === "/ifsc-codes" ? "page" : undefined}
                onClick={() => navigate("/ifsc-codes")}
              >
                IFSC Codes
              </button>
              <button
                type="button"
                className={route.startsWith("/customers") ? "active" : ""}
                aria-current={
                  route.startsWith("/customers") ? "page" : undefined
                }
                onClick={() => navigate("/customers")}
              >
                Customers
              </button>
            </>
          )}
        </nav>
        <div className="account-menu">
          <div className="avatar" aria-hidden="true">
            {accountInitial}
          </div>
          <div>
            <strong>GX account</strong>
            <span>{accountLabel}</span>
          </div>
          <button
            type="button"
            className="profile-button"
            onClick={() => navigate("/profile")}
          >
            My Profile
          </button>
          <button type="button" onClick={logout}>
            Sign out
          </button>
        </div>
      </aside>
      <section className="bank-content">
        {route === "/" && (
          <Dashboard
            role={role}
            accessToken={accessToken}
            navigate={navigate}
          />
        )}
        {route === "/accounts" && (
          <Accounts role={role} accessToken={accessToken} navigate={navigate} />
        )}
        {route === "/beneficiaries/add" && role === "CUSTOMER" && (
          <AddBeneficiary accessToken={accessToken} />
        )}
        {route === "/beneficiaries" && role === "CUSTOMER" && (
          <ViewBeneficiaries accessToken={accessToken} />
        )}
        {route === "/pending-users" && role === "ADMIN" && (
          <PendingUsers accessToken={accessToken} />
        )}
        {route === "/profile" && <MyProfilePage accessToken={accessToken} />}
        {route === "/ifsc-codes" && role === "ADMIN" && (
          <IfscCodes accessToken={accessToken} />
        )}
        {route === "/customers" && role === "ADMIN" && (
          <Customers accessToken={accessToken} navigate={navigate} />
        )}
        {route.startsWith("/customers/") && role === "ADMIN" && (
          <CustomerDetail
            accessToken={accessToken}
            subjectId={decodeURIComponent(route.slice("/customers/".length))}
          />
        )}
        {route === "/transactions" && role === "CUSTOMER" && (
          <Payments accessToken={accessToken} />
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
  const [summary, setSummary] = useState<AdminDashboardSummary | null>(null);
  const [loading, setLoading] = useState(role === "CUSTOMER");
  const [summaryLoading, setSummaryLoading] = useState(role === "ADMIN");
  const [summaryAttempt, setSummaryAttempt] = useState(0);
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

  useEffect(() => {
    if (role !== "ADMIN") return;
    let active = true;
    setSummaryLoading(true);
    setSummary(null);
    setError(null);
    getAdminDashboardSummary(accessToken)
      .then((value) => {
        if (active) setSummary(value);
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
        if (active) setSummaryLoading(false);
      });
    return () => {
      active = false;
    };
  }, [role, accessToken, summaryAttempt]);

  return (
    <div className="page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">
            {role === "ADMIN" ? "Administrator" : "Customer"}
          </p>
          <h1>{role === "ADMIN" ? "Dashboard" : "Your banking dashboard"}</h1>
        </div>
      </div>
      <ApiErrorBanner error={error} />
      {role === "ADMIN" && error && !summaryLoading && (
        <div className="admin-overview-recovery">
          <p>Overview data is unavailable. Try loading it again.</p>
          <button
            type="button"
            className="secondary-button"
            onClick={() => setSummaryAttempt((attempt) => attempt + 1)}
          >
            Retry overview
          </button>
        </div>
      )}
      {loading ? (
        <div className="state-card" role="status">
          <span className="spinner" />
          Loading dashboard…
        </div>
      ) : role === "ADMIN" ? (
        <>
          <AdminDashboardSummaryPanel
            loading={summaryLoading}
            summary={summary}
          />
        </>
      ) : (
        <>
          <section className="metric-grid" aria-label="Customer overview">
            <article>
              <p>Accounts</p>
              <h2>{accounts.length}</h2>
              <span>{accounts.length === 1 ? "Account" : "Accounts"}</span>
            </article>
            <article>
              <p>Beneficiaries</p>
              <h2>{beneficiaries.length}</h2>
              <span>
                {beneficiaries.length === 1
                  ? "Saved recipient"
                  : "Saved recipients"}
              </span>
            </article>
          </section>
          <section className="panel">
            <div className="panel-heading">
              <h2>Quick actions</h2>
            </div>
            <div className="quick-actions">
              <button
                type="button"
                className="primary-button"
                onClick={() => navigate("/accounts")}
              >
                View accounts
              </button>
              <button
                type="button"
                className="secondary-button"
                onClick={() => navigate("/beneficiaries/add")}
              >
                Add beneficiary
              </button>
            </div>
          </section>
        </>
      )}
    </div>
  );
}

function Accounts({
  role,
  accessToken,
  navigate,
}: {
  role: BankingRole;
  accessToken: string;
  navigate: (path: string) => void;
}) {
  const [accounts, setAccounts] = useState<Account[]>([]);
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

  return (
    <div className="page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Accounts</p>
          <h1>
            {role === "ADMIN" ? "Create customer account" : "Your accounts"}
          </h1>
        </div>
      </div>
      <ApiErrorBanner error={error} />
      {role === "ADMIN" ? (
        <section className="panel account-create-panel">
          <div className="panel-heading">
            <h2>Select a customer</h2>
          </div>
          <p>Choose an eligible customer and select an existing IFSC code.</p>
          <button
            type="button"
            className="primary-button"
            onClick={() => navigate("/customers")}
          >
            View customers
          </button>
        </section>
      ) : loading ? (
        <div className="state-card" role="status">
          <span className="spinner" />
          Loading accounts…
        </div>
      ) : accounts.length === 0 ? (
        <div className="state-card">
          <h2>No accounts</h2>
          <p>No account records are available.</p>
        </div>
      ) : (
        <section className="panel">
          <div className="panel-heading">
            <h2>Account records</h2>
            <span>
              {accounts.length} {accounts.length === 1 ? "account" : "accounts"}
            </span>
          </div>
          <div className="account-grid">
            {accounts.map((account) => (
              <article className="account-card" key={account.accountNumber}>
                <div>
                  <p>GX Bank account</p>
                  <span className="status-pill">{account.status}</span>
                </div>
                <h2>₹{account.balance.toLocaleString("en-IN")}</h2>
                <p className="account-number">{account.accountNumber}</p>
                <dl>
                  <div>
                    <dt>IFSC code</dt>
                    <dd>{account.ifscCode}</dd>
                  </div>
                  <div>
                    <dt>Currency</dt>
                    <dd>{account.currency}</dd>
                  </div>
                  <div>
                    <dt>Status</dt>
                    <dd>{account.status}</dd>
                  </div>
                </dl>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function AddBeneficiary({ accessToken }: { accessToken: string }) {
  const [form, setForm] = useState({
    accountNumber: "",
    ifscCode: "",
    nickname: "",
  });
  const [error, setError] = useState<BankingApiError | null>(null);
  const [success, setSuccess] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSuccess(false);
    if (!/^\d{12}$/.test(form.accountNumber)) {
      setError(
        new BankingApiError(
          "validation",
          422,
          "ER_422",
          "accountNumber",
          null,
          "Account number must contain exactly 12 digits.",
        ),
      );
      return;
    }
    if (!/^[A-Z]{4}$/.test(form.ifscCode.trim().toUpperCase())) {
      setError(
        new BankingApiError(
          "validation",
          422,
          "ER_422",
          "ifscCode",
          null,
          "IFSC code must contain exactly four uppercase letters.",
        ),
      );
      return;
    }
    if (!form.nickname.trim()) {
      setError(
        new BankingApiError(
          "validation",
          422,
          "ER_422",
          "nickname",
          null,
          "Nickname is required.",
        ),
      );
      return;
    }
    setSubmitting(true);
    try {
      await addBeneficiary(accessToken, {
        ...form,
        ifscCode: form.ifscCode.trim().toUpperCase(),
      });
      setSuccess(true);
      setForm({
        accountNumber: "",
        ifscCode: "",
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
      <div className="page-heading">
        <div>
          <p className="eyebrow">Beneficiaries</p>
          <h1>Add beneficiary</h1>
        </div>
      </div>
      <ApiErrorBanner error={error} />
      {success && (
        <p className="success-message" role="status">
          Beneficiary added.
        </p>
      )}
      <section className="panel account-create-panel">
        <div className="panel-heading">
          <h2>Recipient details</h2>
        </div>
        <form className="bank-form" onSubmit={submit}>
          {(
            [
              ["accountNumber", "Account number"],
              ["ifscCode", "IFSC"],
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
                aria-describedby={
                  error?.field === key ? `${key}-error` : undefined
                }
              />
              {error?.field === key && error.reason && (
                <span id={`${key}-error`} className="field-error">
                  {error.reason}
                </span>
              )}
            </label>
          ))}
          <button
            type="submit"
            className="primary-button"
            disabled={submitting}
          >
            {submitting ? "Adding…" : "Add beneficiary"}
          </button>
        </form>
      </section>
    </div>
  );
}

function ViewBeneficiaries({ accessToken }: { accessToken: string }) {
  const [beneficiaries, setBeneficiaries] = useState<Beneficiary[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [selected, setSelected] = useState<Beneficiary | null>(null);
  const [sourceAccountNumber, setSourceAccountNumber] = useState("");
  const [amount, setAmount] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<BankingApiError | null>(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([
      getCustomerBeneficiaries(accessToken),
      getCustomerAccounts(accessToken),
    ])
      .then(([beneficiaryValues, accountValues]) => {
        if (active) {
          setBeneficiaries(beneficiaryValues);
          setAccounts(accountValues);
        }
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

  async function transfer(event: FormEvent) {
    event.preventDefault();
    if (!selected) return;
    setError(null);
    setSuccess(false);
    const numericAmount = Number(amount);
    const source = accounts.find(
      (account) => account.accountNumber === sourceAccountNumber,
    );
    if (!source) {
      setError(
        new BankingApiError(
          "validation",
          422,
          "ER_422",
          "sourceAccountNumber",
          null,
          "Select one of your accounts.",
        ),
      );
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError(
        new BankingApiError(
          "validation",
          422,
          "ER_422",
          "amount",
          null,
          "Enter a valid positive amount.",
        ),
      );
      return;
    }
    if (source.balance - numericAmount < 100) {
      setError(
        new BankingApiError(
          "validation",
          422,
          "ER_422",
          "amount",
          null,
          "The source balance must remain at least INR 100.",
        ),
      );
      return;
    }
    setSubmitting(true);
    try {
      await createPayment(accessToken, {
        sourceAccountNumber,
        destinationAccountNumber: selected.accountNumber,
        destinationIfscCode: selected.ifscCode,
        amount: numericAmount,
      });
      setSuccess(true);
      setAmount("");
      setAccounts(await getCustomerAccounts(accessToken));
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
      <div className="page-heading">
        <div>
          <p className="eyebrow">Beneficiaries</p>
          <h1>View beneficiaries</h1>
        </div>
      </div>
      <ApiErrorBanner error={error} />
      {loading ? (
        <div className="state-card" role="status">
          <span className="spinner" />
          Loading beneficiaries…
        </div>
      ) : beneficiaries.length === 0 ? (
        <div className="state-card">
          <h2>No beneficiaries</h2>
          <p>No beneficiary records are available.</p>
        </div>
      ) : (
        <>
          <section className="panel">
            <div className="panel-heading">
              <h2>Saved beneficiaries</h2>
              <span>
                {beneficiaries.length}{" "}
                {beneficiaries.length === 1 ? "recipient" : "recipients"}
              </span>
            </div>
            <div className="table-wrap admin-table beneficiary-table">
              <table>
                <thead>
                  <tr>
                    <th scope="col">Nickname</th>
                    <th scope="col">Account number</th>
                    <th scope="col">IFSC</th>
                    <th scope="col">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {beneficiaries.map((beneficiary) => (
                    <tr
                      key={`${beneficiary.accountNumber}-${beneficiary.nickname}`}
                    >
                      <td>
                        <strong>{beneficiary.nickname}</strong>
                      </td>
                      <td>{beneficiary.accountNumber}</td>
                      <td>{beneficiary.ifscCode}</td>
                      <td>
                        <button
                          type="button"
                          className="table-link"
                          onClick={() => {
                            setSelected(beneficiary);
                            setSuccess(false);
                            setError(null);
                          }}
                        >
                          Select
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          {selected && (
            <div
              className="modal-backdrop"
              role="presentation"
              onMouseDown={(event) => {
                if (event.target === event.currentTarget && !submitting) {
                  setSelected(null);
                  setAmount("");
                  setSourceAccountNumber("");
                  setError(null);
                }
              }}
            >
              <section
                className="payment-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="payment-modal-title"
              >
                <button
                  type="button"
                  className="modal-close"
                  aria-label="Close payment"
                  disabled={submitting}
                  onClick={() => {
                    setSelected(null);
                    setAmount("");
                    setSourceAccountNumber("");
                    setSuccess(false);
                    setError(null);
                  }}
                >
                  ×
                </button>
                {success ? (
                  <div className="payment-success" role="status">
                    <div className="success-icon">✓</div>
                    <p className="eyebrow">Payment completed</p>
                    <h2 id="payment-modal-title">Transfer successful</h2>
                    <p>
                      Payment to <strong>{selected.nickname}</strong> was
                      completed.
                    </p>
                    <button
                      type="button"
                      className="primary-button"
                      onClick={() => {
                        setSelected(null);
                        setAmount("");
                        setSourceAccountNumber("");
                        setSuccess(false);
                      }}
                    >
                      Close
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="payment-modal-header">
                      <p className="eyebrow">Make a payment</p>
                      <h2 id="payment-modal-title">Pay {selected.nickname}</h2>
                      <p>
                        {selected.accountNumber} · {selected.ifscCode}
                      </p>
                    </div>
                    <ApiErrorBanner error={error} />
                    <form
                      className="bank-form payment-form"
                      onSubmit={transfer}
                    >
                      <label>
                        From your account
                        <select
                          required
                          value={sourceAccountNumber}
                          onChange={(event) =>
                            setSourceAccountNumber(event.target.value)
                          }
                        >
                          <option value="">Select source account</option>
                          {accounts.map((account) => (
                            <option
                              key={account.accountNumber}
                              value={account.accountNumber}
                            >
                              {account.accountNumber} — {account.ifscCode} — INR{" "}
                              {account.balance}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Destination account
                        <input value={selected.accountNumber} readOnly />
                      </label>
                      <label>
                        Destination IFSC
                        <input value={selected.ifscCode} readOnly />
                      </label>
                      <label>
                        Amount (INR)
                        <input
                          required
                          type="number"
                          min="0.01"
                          step="0.01"
                          value={amount}
                          onChange={(event) => setAmount(event.target.value)}
                        />
                      </label>
                      <button
                        className="primary-button"
                        type="submit"
                        disabled={submitting}
                      >
                        {submitting ? "Processing…" : "Transfer payment"}
                      </button>
                    </form>
                  </>
                )}
              </section>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function PendingUsers({ accessToken }: { accessToken: string }) {
  const [users, setUsers] = useState<PendingUser[]>([]);
  const [selected, setSelected] = useState<PendingUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<BankingApiError | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      setUsers(await getPendingUsers(accessToken));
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

  useEffect(() => {
    void load();
  }, [accessToken]);

  async function openUser(subjectId: string) {
    setError(null);
    try {
      setSelected(await getPendingUser(accessToken, subjectId));
    } catch (caught) {
      setError(
        caught instanceof BankingApiError
          ? caught
          : new BankingApiError("unavailable", 0, null, null, null),
      );
    }
  }

  async function chooseRole(role: "ADMIN" | "CUSTOMER") {
    if (!selected) return;
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      await assignUserRole(accessToken, selected.subjectId, role);
      setSuccess(`${selected.username} is now assigned ${role}.`);
      setSelected(null);
      await load();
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
      <div className="page-heading">
        <div>
          <p className="eyebrow">Administration</p>
          <h1>Pending requests</h1>
        </div>
      </div>
      <ApiErrorBanner error={error} />
      {success && (
        <p className="success-message" role="status">
          {success}
        </p>
      )}
      {loading ? (
        <div className="state-card" role="status">
          <span className="spinner" />
          Loading pending users…
        </div>
      ) : users.length === 0 ? (
        <div className="state-card">
          <h2>No pending requests</h2>
          <p>All registered users have an assigned GX Bank role.</p>
        </div>
      ) : (
        <section className="panel">
          <div className="panel-heading">
            <h2>Registered users awaiting approval</h2>
            <span>{users.length} pending</span>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th scope="col">Username</th>
                  <th scope="col">Email</th>
                  <th scope="col">First name</th>
                  <th scope="col">Last name</th>
                  <th scope="col">Registration time</th>
                  <th scope="col">Status</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => (
                  <tr key={user.subjectId}>
                    <td>
                      <strong>{user.username}</strong>
                    </td>
                    <td>{user.email || "—"}</td>
                    <td>{user.firstName || "—"}</td>
                    <td>{user.lastName || "—"}</td>
                    <td>{formatRegistrationTime(user.registrationTime)}</td>
                    <td>
                      <span className="status-pill pending">PENDING</span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="table-link"
                        onClick={() => void openUser(user.subjectId)}
                      >
                        Review
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      {selected && (
        <section
          className="panel role-panel"
          aria-labelledby="role-review-title"
        >
          <div className="role-review-header">
            <div>
              <p className="role-review-eyebrow">Registration review</p>
              <h2 id="role-review-title">Review user details</h2>
              <p>Review this registration and assign an appropriate role.</p>
            </div>
            <span className="status-pill pending">Pending approval</span>
          </div>
          <div className="role-review-identity">
            <div className="role-review-avatar" aria-hidden="true">
              {(selected.firstName || selected.username)
                .slice(0, 1)
                .toUpperCase()}
            </div>
            <div className="role-review-person">
              <h3>
                {`${selected.firstName || ""} ${selected.lastName || ""}`.trim() ||
                  selected.username}
              </h3>
              <p>{selected.email || "Email not provided"}</p>
            </div>
          </div>
          <dl className="role-review-details">
            <div>
              <dt>Username</dt>
              <dd>{selected.username}</dd>
            </div>
            <div>
              <dt>Email</dt>
              <dd>{selected.email || "—"}</dd>
            </div>
            <div>
              <dt>First name</dt>
              <dd>{selected.firstName || "—"}</dd>
            </div>
            <div>
              <dt>Last name</dt>
              <dd>{selected.lastName || "—"}</dd>
            </div>
            <div>
              <dt>Registration time</dt>
              <dd>{formatRegistrationTime(selected.registrationTime)}</dd>
            </div>
          </dl>
          <div className="role-review-action-heading">
            <h3>Assign role</h3>
            <p>Select the access this user should receive.</p>
          </div>
          <div className="role-actions">
            <button
              type="button"
              className="primary-button"
              disabled={submitting}
              onClick={() => void chooseRole("CUSTOMER")}
            >
              Assign Customer
            </button>
            <button
              type="button"
              className="secondary-button"
              disabled={submitting}
              onClick={() => void chooseRole("ADMIN")}
            >
              Assign Admin
            </button>
          </div>
        </section>
      )}
    </div>
  );
}

function MyProfilePage({ accessToken }: { accessToken: string }) {
  const [profile, setProfile] = useState<MyProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<BankingApiError | null>(null);

  useEffect(() => {
    let active = true;
    getMyProfile(accessToken)
      .then((value) => {
        if (active) setProfile(value);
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
      <div className="page-heading">
        <div>
          <p className="eyebrow">Account</p>
          <h1>My profile</h1>
        </div>
      </div>
      <ApiErrorBanner error={error} />
      {loading ? (
        <div className="state-card" role="status">
          <span className="spinner" />
          Loading profile…
        </div>
      ) : profile ? (
        <section className="panel profile-panel">
          <div className="profile-avatar">
            {(profile.firstName || profile.username || "G")
              .slice(0, 1)
              .toUpperCase()}
          </div>
          <div className="profile-details">
            <h2>
              {`${profile.firstName || ""} ${profile.lastName || ""}`.trim() ||
                profile.username}
            </h2>
            <p>{profile.username}</p>
          </div>
          <dl className="profile-fields">
            <div>
              <dt>Username</dt>
              <dd>{profile.username}</dd>
            </div>
            <div>
              <dt>Email</dt>
              <dd>{profile.email || "—"}</dd>
            </div>
            <div>
              <dt>Role</dt>
              <dd>{profile.role}</dd>
            </div>
            <div>
              <dt>Subject ID</dt>
              <dd>{profile.subjectId}</dd>
            </div>
            <div>
              <dt>First name</dt>
              <dd>{profile.firstName || "—"}</dd>
            </div>
            <div>
              <dt>Last name</dt>
              <dd>{profile.lastName || "—"}</dd>
            </div>
          </dl>
        </section>
      ) : null}
    </div>
  );
}

function PendingApproval({
  username,
  logout,
}: {
  username: string;
  logout: () => void;
}) {
  return (
    <section className="dashboard-card pending-card" aria-live="polite">
      <div className="brand-mark">GX</div>
      <div className="dashboard-content">
        <p className="eyebrow">Registration received</p>
        <h1>Your Bank role request is pending</h1>
        <p>
          Hello {username}. Your registration is complete. A GX Bank
          administrator will review your request and assign either the Customer
          or Admin role.
        </p>
        <div className="auth-panel">
          <button type="button" className="auth-secondary" onClick={logout}>
            Sign out
          </button>
        </div>
      </div>
    </section>
  );
}

function IfscCodes({ accessToken }: { accessToken: string }) {
  const [codes, setCodes] = useState<IfscCode[]>([]);
  const [form, setForm] = useState({ ifscCode: "", city: "", state: "" });
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<BankingApiError | null>(null);
  async function load() {
    setLoading(true);
    setError(null);
    try {
      setCodes(await listAdminIfscCodes(accessToken));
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
  useEffect(() => {
    void load();
  }, [accessToken]);
  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const ifscCode = form.ifscCode.trim().toUpperCase();
    if (!/^[A-Z]{4}$/.test(ifscCode)) {
      setError(
        new BankingApiError(
          "validation",
          422,
          "ER_422",
          "ifscCode",
          null,
          "Code must contain exactly four uppercase letters.",
        ),
      );
      return;
    }
    if (!form.city.trim() || !form.state.trim()) {
      setError(
        new BankingApiError(
          "validation",
          422,
          "ER_422",
          "city",
          null,
          "City and state are required.",
        ),
      );
      return;
    }
    setSubmitting(true);
    try {
      const created = await createAdminIfscCode(accessToken, {
        ifscCode,
        city: form.city.trim(),
        state: form.state.trim(),
      });
      setCodes((current) =>
        [...current, created].sort((a, b) =>
          a.ifscCode.localeCompare(b.ifscCode),
        ),
      );
      setForm({ ifscCode: "", city: "", state: "" });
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
      <div className="page-heading">
        <div>
          <p className="eyebrow">Administrator</p>
          <h1>IFSC codes</h1>
        </div>
      </div>
      <ApiErrorBanner error={error} />
      <section className="panel">
        <div className="panel-heading">
          <h2>Add a code</h2>
        </div>
        <form className="bank-form" onSubmit={submit}>
          <label>
            Four-letter code
            <input
              id="ifscCode"
              required
              maxLength={4}
              value={form.ifscCode}
              onChange={(e) =>
                setForm((c) => ({ ...c, ifscCode: e.target.value }))
              }
            />
          </label>
          <label>
            City
            <input
              id="city"
              required
              value={form.city}
              onChange={(e) => setForm((c) => ({ ...c, city: e.target.value }))}
            />
          </label>
          <label>
            State or union territory
            <input
              id="state"
              required
              value={form.state}
              onChange={(e) =>
                setForm((c) => ({ ...c, state: e.target.value }))
              }
            />
          </label>
          <button
            className="primary-button"
            type="submit"
            disabled={submitting}
          >
            {submitting ? "Adding…" : "Add code"}
          </button>
        </form>
      </section>
      <section className="panel">
        <div className="panel-heading">
          <h2>Existing codes</h2>
          <span>{codes.length}</span>
        </div>
        {loading ? (
          <div className="state-card" role="status">
            Loading codes…
          </div>
        ) : codes.length === 0 ? (
          <div className="state-card">
            <h2>No codes</h2>
            <p>No IFSC codes are available.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Code</th>
                  <th>City</th>
                  <th>State</th>
                </tr>
              </thead>
              <tbody>
                {codes.map((code) => (
                  <tr key={code.ifscCode}>
                    <td>
                      <strong>{code.ifscCode}</strong>
                    </td>
                    <td>{code.city}</td>
                    <td>{code.state}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function Customers({
  accessToken,
  navigate,
}: {
  accessToken: string;
  navigate: (path: string) => void;
}) {
  const [customers, setCustomers] = useState<AdminCustomerSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<BankingApiError | null>(null);
  useEffect(() => {
    let active = true;
    listAdminCustomers(accessToken)
      .then((value) => {
        if (active) setCustomers(value);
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
      <div className="page-heading">
        <div>
          <p className="eyebrow">Administrator</p>
          <h1>Customers</h1>
        </div>
      </div>
      <ApiErrorBanner error={error} />
      {loading ? (
        <div className="state-card" role="status">
          Loading customers…
        </div>
      ) : customers.length === 0 ? (
        <div className="state-card">
          <h2>No customers</h2>
        </div>
      ) : (
        <section className="panel">
          <div className="panel-heading">
            <h2>Customer records</h2>
            <span>
              {customers.length}{" "}
              {customers.length === 1 ? "customer" : "customers"}
            </span>
          </div>
          <div className="table-wrap admin-table">
            <table>
              <thead>
                <tr>
                  <th scope="col">Username</th>
                  <th scope="col">Email</th>
                  <th scope="col">First name</th>
                  <th scope="col">Last name</th>
                  <th scope="col">Status</th>
                  <th scope="col">Accounts</th>
                  <th scope="col">Registration time</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                {customers.map((customer) => (
                  <tr key={customer.subjectId}>
                    <td>
                      <strong>{customer.username}</strong>
                    </td>
                    <td>{customer.email || "—"}</td>
                    <td>{customer.firstName || "—"}</td>
                    <td>{customer.lastName || "—"}</td>
                    <td>
                      <span
                        className={`status-pill ${customer.locked || !customer.enabled ? "locked" : "active"}`}
                      >
                        {accountStatusLabel(customer)}
                      </span>
                    </td>
                    <td>{customer.accountCount ?? 0}</td>
                    <td>{formatRegistrationTime(customer.registrationTime)}</td>
                    <td>
                      <button
                        type="button"
                        className="table-link"
                        onClick={() =>
                          navigate(
                            `/customers/${encodeURIComponent(customer.subjectId)}`,
                          )
                        }
                      >
                        View details
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

function CustomerDetail({
  accessToken,
  subjectId,
}: {
  accessToken: string;
  subjectId: string;
}) {
  const [detail, setDetail] = useState<
    (AdminCustomerDetail & { accounts?: Account[] }) | null
  >(null);
  const [codes, setCodes] = useState<IfscCode[]>([]);
  const [selectedCode, setSelectedCode] = useState("");
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<BankingApiError | null>(null);
  useEffect(() => {
    let active = true;
    Promise.all([
      getAdminCustomer(accessToken, subjectId),
      listAdminIfscCodes(accessToken),
    ])
      .then(([customer, availableCodes]) => {
        if (active) {
          setDetail(customer);
          setCodes(availableCodes);
        }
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
  }, [accessToken, subjectId]);
  async function createForCustomer(event: FormEvent) {
    event.preventDefault();
    if (!selectedCode) {
      setError(
        new BankingApiError(
          "validation",
          422,
          "ER_422",
          "ifscCode",
          null,
          "Select an existing IFSC code.",
        ),
      );
      return;
    }
    setCreating(true);
    setError(null);
    try {
      const account = await createAccount(accessToken, subjectId, selectedCode);
      setDetail((current) =>
        current
          ? { ...current, accounts: [...(current.accounts ?? []), account] }
          : current,
      );
    } catch (caught) {
      setError(
        caught instanceof BankingApiError
          ? caught
          : new BankingApiError("unavailable", 0, null, null, null),
      );
    } finally {
      setCreating(false);
    }
  }
  if (loading)
    return (
      <div className="state-card" role="status">
        <span className="spinner" />
        Loading customer details…
      </div>
    );
  if (!detail) return null;
  return (
    <div className="page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Customer</p>
          <h1>Details</h1>
        </div>
      </div>
      <ApiErrorBanner error={error} />
      <section className="panel">
        <div className="panel-heading">
          <h2>Customer details</h2>
        </div>
        <div className="profile-panel">
          <div className="profile-avatar">
            {detail.username.slice(0, 1).toUpperCase()}
          </div>
          <div className="profile-details">
            <h2>
              {`${detail.firstName || ""} ${detail.lastName || ""}`.trim() ||
                detail.username}
            </h2>
            <p>GX Bank customer</p>
            <span
              className={`status-pill ${detail.locked || !detail.enabled ? "locked" : "active"}`}
            >
              {detail.locked || !detail.enabled ? "Locked" : "Active"}
            </span>
          </div>
          <dl className="profile-fields">
            <div>
              <dt>Username</dt>
              <dd>{detail.username}</dd>
            </div>
            <div>
              <dt>Email</dt>
              <dd>{detail.email || "—"}</dd>
            </div>
            <div>
              <dt>First name</dt>
              <dd>{detail.firstName || "—"}</dd>
            </div>
            <div>
              <dt>Last name</dt>
              <dd>{detail.lastName || "—"}</dd>
            </div>
            <div>
              <dt>Accounts</dt>
              <dd>{detail.accountCount ?? detail.accounts?.length ?? 0}</dd>
            </div>
            <div>
              <dt>Registration time</dt>
              <dd>{formatRegistrationTime(detail.registrationTime)}</dd>
            </div>
          </dl>
        </div>
      </section>
      <section className="panel">
        <div className="panel-heading">
          <h2>Accounts</h2>
        </div>
        {detail.accounts?.length === 0 ? (
          <div className="state-card">
            <h2>No accounts</h2>
            <p>This customer has no accounts.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Account number</th>
                  <th>IFSC code</th>
                  <th>Balance</th>
                  <th>Currency</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {(detail.accounts ?? []).map((account) => (
                  <tr key={account.accountNumber}>
                    <td>{account.accountNumber}</td>
                    <td>{account.ifscCode}</td>
                    <td>₹{account.balance.toLocaleString("en-IN")}</td>
                    <td>{account.currency}</td>
                    <td>{account.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <section className="panel ifsc-select-panel">
        <div className="panel-heading">
          <h2>Add account</h2>
        </div>
        <form className="bank-form" onSubmit={createForCustomer}>
          <label>
            Select an IFSC code
            <select
              id="ifscCode"
              required
              value={selectedCode}
              onChange={(e) => setSelectedCode(e.target.value)}
            >
              <option value="">Choose an IFSC code</option>
              {codes.map((code) => (
                <option key={code.ifscCode} value={code.ifscCode}>
                  {code.ifscCode} - {code.city}, {code.state}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className="primary-button" disabled={creating}>
            {creating ? "Creating…" : "Create account"}
          </button>
        </form>
      </section>
    </div>
  );
}

function Payments({ accessToken }: { accessToken: string }) {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<BankingApiError | null>(null);

  useEffect(() => {
    let active = true;
    listPayments(accessToken)
      .then((history) => {
        if (active) setPayments(history);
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
      <div className="page-heading">
        <div>
          <p className="eyebrow">Customer</p>
          <h1>View Transactions</h1>
        </div>
      </div>
      <ApiErrorBanner error={error} />
      {loading ? (
        <div className="state-card" role="status">
          <span className="spinner" />
          Loading transactions…
        </div>
      ) : payments.length === 0 ? (
        <div className="state-card">
          <h2>No transactions</h2>
          <p>No payment records are available.</p>
        </div>
      ) : (
        <section className="panel">
          <div className="panel-heading">
            <h2>Transaction history</h2>
            <span>{payments.length}</span>
          </div>
          <div className="table-wrap admin-table">
            <table>
              <thead>
                <tr>
                  <th scope="col">Direction</th>
                  <th scope="col">Created</th>
                  <th scope="col">Source account</th>
                  <th scope="col">Destination account</th>
                  <th scope="col">IFSC</th>
                  <th scope="col">Amount</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((payment) => (
                  <tr key={payment.paymentId}>
                    <td>
                      <TransactionDirection direction={payment.direction} />
                    </td>
                    <td>{formatRegistrationTime(payment.createdAt)}</td>
                    <td>{payment.sourceAccountNumber}</td>
                    <td>{payment.destinationAccountNumber}</td>
                    <td>{payment.destinationIfscCode}</td>
                    <td>₹{payment.amount.toLocaleString("en-IN")}</td>
                    <td>
                      <span className="status-pill active">
                        {payment.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

function AdminDashboardSummaryPanel({
  loading,
  summary,
}: {
  loading: boolean;
  summary: AdminDashboardSummary | null;
}) {
  const [query, setQuery] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const rows = summary?.ifscAccountCounts ?? [];
  const matchingRows = normalizedQuery
    ? rows.filter((item) =>
        [item.ifscCode, item.city, item.state].some((value) =>
          value.toLocaleLowerCase().includes(normalizedQuery),
        ),
      )
    : rows;

  if (loading) {
    return (
      <div className="state-card" role="status">
        <span className="spinner" />
        Loading administration overview…
      </div>
    );
  }
  return summary ? (
    <>
      <div className="admin-overview-heading">
        <h2>Operational overview</h2>
        <p>Overall totals from the administration summary.</p>
      </div>
      <section
        className="metric-grid admin-overview-metrics"
        aria-label="Overall administration totals"
      >
        <article>
          <p>Total customers</p>
          <h2>{summary.totalCustomers}</h2>
          <span>Customers in the summary</span>
        </article>
        <article>
          <p>Total accounts</p>
          <h2>{summary.totalAccounts}</h2>
          <span>Accounts in the summary</span>
        </article>
      </section>
      <section
        className="panel admin-breakdown"
        aria-labelledby="admin-breakdown-heading"
      >
        <div className="panel-heading">
          <div>
            <h2 id="admin-breakdown-heading">Accounts by IFSC code and city</h2>
            <p>
              Explore the returned breakdown without changing overall totals.
            </p>
          </div>
        </div>
        {rows.length === 0 ? (
          <div className="admin-breakdown-empty">
            <p>No account breakdown available.</p>
            <span>There are no IFSC account counts to display.</span>
          </div>
        ) : (
          <>
            <div className="admin-breakdown-tools">
              <div className="admin-breakdown-search">
                <label htmlFor="admin-ifsc-search">Search breakdown</label>
                <div className="admin-breakdown-search-controls">
                  <input
                    ref={searchRef}
                    id="admin-ifsc-search"
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    aria-describedby="admin-ifsc-search-help"
                  />
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => {
                      setQuery("");
                      searchRef.current?.focus();
                    }}
                  >
                    Clear search
                  </button>
                </div>
                <p id="admin-ifsc-search-help">
                  Search IFSC code, city or state in the returned rows.
                </p>
              </div>
              <p className="admin-breakdown-count" role="status">
                Showing {matchingRows.length} of {rows.length}{" "}
                {rows.length === 1 ? "location" : "locations"}
              </p>
            </div>
            {matchingRows.length === 0 ? (
              <div className="admin-breakdown-empty">
                <p>No matching locations.</p>
                <span>
                  Try another search or clear the search to see all locations.
                </span>
              </div>
            ) : (
              <div className="table-wrap admin-table">
                <table aria-labelledby="admin-breakdown-heading">
                  <thead>
                    <tr>
                      <th scope="col">IFSC code</th>
                      <th scope="col">City</th>
                      <th scope="col">State</th>
                      <th scope="col">Accounts</th>
                    </tr>
                  </thead>
                  <tbody>
                    {matchingRows.map((item) => (
                      <tr key={item.ifscCode}>
                        <td>
                          <strong>{item.ifscCode}</strong>
                        </td>
                        <td>{item.city}</td>
                        <td>{item.state}</td>
                        <td>{item.accountCount}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </section>
    </>
  ) : null;
}

function formatRegistrationTime(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function accountStatusLabel(customer: AdminCustomerSummary): string {
  return customer.locked || !customer.enabled ? "Locked" : "Active";
}

export default App;
