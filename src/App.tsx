import "./App.css";
import { FormEvent, useEffect, useState } from "react";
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
} from "./api/bankingApi";
import type {
  Account,
  Beneficiary,
  PendingUser,
  MyProfile,
} from "./api/generated/models";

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
      ? ["/", "/accounts", "/pending-users", "/profile"]
      : role === "CUSTOMER"
        ? ["/", "/accounts", "/beneficiaries/add", "/beneficiaries", "/profile"]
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
      ) : auth.status === "authenticated" && accessToken ? (
        <PendingApproval
          username={getBankingUsername(accessToken)}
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
            </>
          )}
          {role === "ADMIN" && (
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
                className={route === "/pending-users" ? "active" : ""}
                onClick={() => navigate("/pending-users")}
              >
                Pending Requests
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
          <Accounts role={role} accessToken={accessToken} />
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
      <div className="page-heading">
        <div>
          <p className="eyebrow">
            {role === "ADMIN" ? "Administrator" : "Customer"}
          </p>
          <h1>
            {role === "ADMIN"
              ? "Account administration"
              : "Your banking dashboard"}
          </h1>
        </div>
      </div>
      <ApiErrorBanner error={error} />
      {loading ? (
        <div className="state-card" role="status">
          <span className="spinner" />
          Loading dashboard…
        </div>
      ) : role === "ADMIN" ? (
        <>
          <section className="metric-grid" aria-label="Administration overview">
            <article>
              <p>Account operations</p>
              <h2>Create account</h2>
              <span>Assign an account to a registered customer</span>
            </article>
          </section>
          <section className="panel">
            <div className="panel-heading">
              <h2>Account operations panel</h2>
            </div>
            <button
              type="button"
              className="primary-button"
              onClick={() => navigate("/accounts")}
            >
              Create account
            </button>
          </section>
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
      setError(
        new BankingApiError(
          "validation",
          422,
          "ER_422",
          "customerSubjectId",
          null,
          "Registered customer subject ID is required.",
        ),
      );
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
            <h2>New account</h2>
          </div>
          <form className="bank-form" onSubmit={submit}>
            <label>
              Registered customer subject ID
              <input
                id="customerSubjectId"
                required
                className={
                  error?.field === "customerSubjectId"
                    ? "field-invalid"
                    : undefined
                }
                aria-invalid={error?.field === "customerSubjectId"}
                aria-describedby={
                  error?.field === "customerSubjectId"
                    ? "customerSubjectId-error"
                    : undefined
                }
                value={subjectId}
                onChange={(event) => setSubjectId(event.target.value)}
              />
              {error?.field === "customerSubjectId" && error.reason && (
                <span id="customerSubjectId-error" className="field-error">
                  {error.reason}
                </span>
              )}
            </label>
            <p className="fixed-policy">
              Currency: INR · Opening balance: 10000 · Status: ACTIVE
            </p>
            <button
              type="submit"
              className="primary-button"
              disabled={loading || !subjectId.trim()}
            >
              {loading ? "Creating…" : "Create account"}
            </button>
          </form>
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
      setError(
        new BankingApiError(
          "validation",
          422,
          "ER_422",
          "beneficiaryName",
          null,
          "Beneficiary name is required.",
        ),
      );
      return;
    }
    if (!form.accountHolderName.trim()) {
      setError(
        new BankingApiError(
          "validation",
          422,
          "ER_422",
          "accountHolderName",
          null,
          "Account holder name is required.",
        ),
      );
      return;
    }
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
    if (
      !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(form.ifsc) ||
      !form.ifsc.startsWith("GXBK")
    ) {
      setError(
        new BankingApiError(
          "validation",
          422,
          "ER_422",
          "ifsc",
          null,
          "IFSC must use GX Bank format: 4 letters, 0, then 6 letters or digits.",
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
        <section className="panel">
          <div className="panel-heading">
            <h2>Saved beneficiaries</h2>
            <span>
              {beneficiaries.length}{" "}
              {beneficiaries.length === 1 ? "recipient" : "recipients"}
            </span>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Nickname</th>
                  <th>Beneficiary</th>
                  <th>Account holder</th>
                  <th>Account number</th>
                  <th>IFSC</th>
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
                    <td>{beneficiary.beneficiaryName}</td>
                    <td>{beneficiary.accountHolderName}</td>
                    <td>{beneficiary.accountNumber}</td>
                    <td>{beneficiary.ifsc}</td>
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
                  <th>Username</th>
                  <th>First name</th>
                  <th>Last name</th>
                  <th>Email</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => (
                  <tr key={user.subjectId}>
                    <td>
                      <strong>{user.username}</strong>
                    </td>
                    <td>{user.firstName || "—"}</td>
                    <td>{user.lastName || "—"}</td>
                    <td>{user.email || "—"}</td>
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
        <section className="panel role-panel">
          <div className="panel-heading">
            <h2>Assign role</h2>
            <span>{selected.username}</span>
          </div>
          <div className="detail-grid">
            <article className="balance-card">
              <p>Username</p>
              <h2>{selected.username}</h2>
              <span>{selected.subjectId}</span>
            </article>
            <article className="balance-card">
              <p>Name</p>
              <h2>
                {`${selected.firstName || ""} ${selected.lastName || ""}`.trim() ||
                  "—"}
              </h2>
              <span>{selected.email || "—"}</span>
            </article>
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

export default App;
