export type MockApiMode = "success" | "loading" | "empty" | "error";

export interface AccountSummary {
  id: string;
  name: string;
  maskedNumber: string;
  balance: number;
  availableBalance: number;
  currency: string;
  status: "active" | "attention" | "frozen";
  type: "checking" | "savings" | "credit";
}

export interface Transaction {
  id: string;
  description: string;
  date: string;
  amount: number;
  type: "credit" | "debit";
  status: "completed" | "pending" | "failed";
}

export interface CustomerDashboard {
  firstName: string;
  totalBalance: number;
  accounts: AccountSummary[];
  transactions: Transaction[];
}

export interface AccountDetail {
  account: AccountSummary;
  transactions: Transaction[];
}

export interface AdminAccount {
  id: string;
  customerName: string;
  customerId: string;
  name: string;
  maskedNumber: string;
  balance: number;
  currency: string;
  status: "active" | "frozen";
  type: "checking" | "savings" | "credit";
}

export interface AdminDashboard {
  totalCustomers: number;
  totalAccounts: number;
  totalTransactions: number;
  totalBalance: number;
  accounts: AdminAccount[];
}

async function wait(ms: number): Promise<void> {
  await new Promise((resolve) => window.setTimeout(resolve, ms));
}

const customerAccounts: AccountSummary[] = [
  { id: "ca-1", name: "Everyday Checking", maskedNumber: "•••• 4821", balance: 8427.18, availableBalance: 8182.18, currency: "USD", status: "active", type: "checking" },
  { id: "ca-2", name: "High-Yield Savings", maskedNumber: "•••• 9064", balance: 23680.52, availableBalance: 23680.52, currency: "USD", status: "active", type: "savings" },
  { id: "ca-3", name: "GX Credit Card", maskedNumber: "•••• 1188", balance: -1242.64, availableBalance: 4757.36, currency: "USD", status: "attention", type: "credit" },
];

const customerTransactions: Transaction[] = [
  { id: "tx-1", description: "Payroll deposit", date: "Dec 18, 2026", amount: 3200, type: "credit", status: "completed" },
  { id: "tx-2", description: "Neighborhood Market", date: "Dec 17, 2026", amount: -86.42, type: "debit", status: "completed" },
  { id: "tx-3", description: "Monthly savings transfer", date: "Dec 16, 2026", amount: -500, type: "debit", status: "pending" },
  { id: "tx-4", description: "Card reward", date: "Dec 15, 2026", amount: 18.75, type: "credit", status: "completed" },
  { id: "tx-5", description: "Utility payment", date: "Dec 14, 2026", amount: -145.20, type: "debit", status: "failed" },
];

const adminAccounts: AdminAccount[] = [
  { id: "acct-1042-1", customerName: "Avery Morgan", customerId: "cus-1042", name: "Everyday Checking", maskedNumber: "•••• 4821", balance: 42180.18, currency: "USD", status: "active", type: "checking" },
  { id: "acct-1058-1", customerName: "Jordan Lee", customerId: "cus-1058", name: "High-Yield Savings", maskedNumber: "•••• 9064", balance: 12840.44, currency: "USD", status: "active", type: "savings" },
  { id: "acct-1067-1", customerName: "Sam Rivera", customerId: "cus-1067", name: "Private Checking", maskedNumber: "•••• 2236", balance: 86725.09, currency: "USD", status: "frozen", type: "checking" },
  { id: "acct-1081-1", customerName: "Taylor Kim", customerId: "cus-1081", name: "Basic Checking", maskedNumber: "•••• 7710", balance: 214.72, currency: "USD", status: "active", type: "checking" },
];

export async function fetchCustomerDashboard(username: string, mode: MockApiMode = "success"): Promise<CustomerDashboard> {
  await wait(mode === "loading" ? 900 : 420);
  if (mode === "error") throw new Error("Customer data is temporarily unavailable.");
  if (mode === "empty") return { firstName: username, totalBalance: 0, accounts: [], transactions: [] };
  return { firstName: username, totalBalance: customerAccounts.reduce((sum, account) => sum + account.balance, 0), accounts: customerAccounts, transactions: customerTransactions };
}

export async function fetchCustomerAccount(accountId: string, mode: MockApiMode = "success"): Promise<AccountDetail> {
  await wait(mode === "loading" ? 900 : 300);
  if (mode === "error") throw new Error("Account details are temporarily unavailable.");
  const account = customerAccounts.find((item) => item.id === accountId);
  if (!account) throw new Error("Account was not found.");
  return { account, transactions: customerTransactions.map((transaction, index) => ({ ...transaction, id: `${accountId}-${index + 1}` })) };
}

export async function fetchAdminDashboard(mode: MockApiMode = "success"): Promise<AdminDashboard> {
  await wait(mode === "loading" ? 900 : 420);
  if (mode === "error") throw new Error("Administration data is temporarily unavailable.");
  if (mode === "empty") return { totalCustomers: 0, totalAccounts: 0, totalTransactions: 0, totalBalance: 0, accounts: [] };
  return {
    totalCustomers: 24,
    totalAccounts: 41,
    totalTransactions: 1287,
    totalBalance: adminAccounts.reduce((sum, account) => sum + account.balance, 0),
    accounts: adminAccounts,
  };
}

export async function fetchAdminAccount(accountId: string, mode: MockApiMode = "success"): Promise<{ account: AdminAccount; transactions: Transaction[] }> {
  await wait(mode === "loading" ? 900 : 300);
  if (mode === "error") throw new Error("Account details are temporarily unavailable.");
  const account = adminAccounts.find((item) => item.id === accountId);
  if (!account) throw new Error("Account was not found.");
  return { account, transactions: customerTransactions.map((transaction, index) => ({ ...transaction, id: `${accountId}-${index + 1}` })) };
}
