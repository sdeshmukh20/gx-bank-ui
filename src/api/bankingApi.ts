import type { AxiosError } from "axios";
import { Configuration } from "./generated/configuration";
import { AccountsApi } from "./generated/api/accounts-api";
import { BeneficiariesApi } from "./generated/api/beneficiaries-api";
import { AdminProfilesApi } from "./generated/api/admin-profiles-api";
import { UserProfilesApi } from "./generated/api/user-profiles-api";
import { AdminCustomersApi } from "./generated/api/admin-customers-api";
import { AdminIFSCCodesApi } from "./generated/api/admin-ifsccodes-api";
import { PaymentsApi } from "./generated/api/payments-api";
import { AdminDashboardApi } from "./generated/api/admin-dashboard-api";
import type {
  Account,
  AdminCustomerDetail,
  AdminCustomerSummary,
  Beneficiary,
  CreateAccountRequest,
  CreateBeneficiaryRequest,
  CreateIfscCodeRequest,
  CreatePaymentRequest,
  ErrorResponse,
  IfscCode,
  PendingUser,
  Payment,
  AdminDashboardSummary,
  AssignRoleRequest,
  UserRoleAssignment,
  MyProfile,
} from "./generated/models";

export type BankingErrorStatus =
  | "unauthenticated"
  | "forbidden"
  | "missing"
  | "conflict"
  | "validation"
  | "server"
  | "unavailable";

export class BankingApiError extends Error {
  constructor(
    public readonly status: BankingErrorStatus,
    public readonly httpStatus: number,
    public readonly code: string | null,
    public readonly field: string | null,
    public readonly requestId: string | null,
    public readonly reason: string | null = null,
  ) {
    super(code ?? "banking-request-failed");
  }
}

function gatewayBaseUrl(): string {
  const baseUrl = import.meta.env.VITE_GATEWAY_BASE_URL;
  if (!baseUrl) throw new BankingApiError("unavailable", 0, null, null, null);
  return baseUrl.replace(/\/+$/, "");
}

function requestId(): string {
  return typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `gx-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function authorizedConfiguration(
  accessToken: string,
  id: string,
): Configuration {
  return new Configuration({
    basePath: gatewayBaseUrl(),
    accessToken,
    baseOptions: {
      headers: { "X-Request-ID": id, Accept: "application/json" },
    },
  });
}

function toBankingError(
  error: unknown,
  fallbackRequestId: string,
): BankingApiError {
  const axiosError = error as AxiosError<ErrorResponse>;
  const httpStatus = axiosError.response?.status ?? 0;
  const responseRequestId = axiosError.response?.headers?.["x-request-id"] as
    | string
    | undefined;
  const body = axiosError.response?.data;
  const stableRequestId =
    body?.requestId ?? responseRequestId ?? fallbackRequestId;
  const code = body?.code ?? null;
  const field = body?.field ?? null;
  const reason = body?.message ?? null;

  const status: BankingErrorStatus =
    httpStatus === 401
      ? "unauthenticated"
      : httpStatus === 403
        ? "forbidden"
        : httpStatus === 404
          ? "missing"
          : httpStatus === 409
            ? "conflict"
            : httpStatus === 400 || httpStatus === 422
              ? "validation"
              : httpStatus >= 500
                ? "server"
                : "unavailable";

  console.error(
    JSON.stringify({
      timestamp: new Date().toISOString(),
      level: "ERROR",
      service: "gx-bank-ui",
      "request-id": stableRequestId,
      "user-id": "authenticated",
      component: "BankingApi",
      event: "banking_request_failed",
      status: httpStatus,
      "duration-ms": 0,
      message: "Banking request failed",
    }),
  );

  return new BankingApiError(
    status,
    httpStatus,
    code,
    field,
    stableRequestId,
    reason,
  );
}

async function execute<T>(
  accessToken: string,
  operation: (configuration: Configuration, id: string) => Promise<T>,
): Promise<T> {
  const id = requestId();
  try {
    return await operation(authorizedConfiguration(accessToken, id), id);
  } catch (error) {
    throw toBankingError(error, id);
  }
}

export function getCustomerAccounts(accessToken: string): Promise<Account[]> {
  return execute(accessToken, async (configuration) => {
    const response = await new AccountsApi(configuration).getCustomerAccounts();
    return response.data;
  });
}

export function createAccount(
  accessToken: string,
  customerSubjectId: string,
  ifscCode: string,
): Promise<Account> {
  const payload: CreateAccountRequest = { customerSubjectId, ifscCode };
  return execute(accessToken, async (configuration) => {
    const response = await new AccountsApi(configuration).createAccount(
      payload,
    );
    return response.data;
  });
}

export function getCustomerBeneficiaries(
  accessToken: string,
): Promise<Beneficiary[]> {
  return execute(accessToken, async (configuration) => {
    const response = await new BeneficiariesApi(
      configuration,
    ).getCustomerBeneficiaries();
    return response.data;
  });
}

export function addBeneficiary(
  accessToken: string,
  payload: CreateBeneficiaryRequest,
): Promise<Beneficiary> {
  return execute(accessToken, async (configuration) => {
    const response = await new BeneficiariesApi(configuration).addBeneficiary(
      payload,
    );
    return response.data;
  });
}

export function getPendingUsers(accessToken: string): Promise<PendingUser[]> {
  return execute(accessToken, async (configuration) => {
    const response = await new AdminProfilesApi(
      configuration,
    ).getPendingUsers();
    return response.data;
  });
}

export function getPendingUser(
  accessToken: string,
  subjectId: string,
): Promise<PendingUser> {
  return execute(accessToken, async (configuration) => {
    const response = await new AdminProfilesApi(configuration).getPendingUser(
      subjectId,
    );
    return response.data;
  });
}

export function assignUserRole(
  accessToken: string,
  subjectId: string,
  role: AssignRoleRequest["role"],
): Promise<UserRoleAssignment> {
  return execute(accessToken, async (configuration) => {
    const response = await new AdminProfilesApi(configuration).assignUserRole(
      subjectId,
      { role },
    );
    return response.data;
  });
}

export function getMyProfile(accessToken: string): Promise<MyProfile> {
  return execute(accessToken, async (configuration) => {
    const response = await new UserProfilesApi(configuration).getMyProfile();
    return response.data;
  });
}

export function listAdminCustomers(
  accessToken: string,
): Promise<AdminCustomerSummary[]> {
  return execute(accessToken, async (configuration) => {
    const response = await new AdminCustomersApi(
      configuration,
    ).listAdminCustomers();
    return response.data;
  });
}

export function getAdminCustomer(
  accessToken: string,
  subjectId: string,
): Promise<AdminCustomerDetail> {
  return execute(accessToken, async (configuration) => {
    const response = await new AdminCustomersApi(
      configuration,
    ).getAdminCustomer(subjectId);
    return response.data;
  });
}

export function listAdminIfscCodes(accessToken: string): Promise<IfscCode[]> {
  return execute(accessToken, async (configuration) => {
    const response = await new AdminIFSCCodesApi(
      configuration,
    ).listAdminIfscCodes();
    return response.data;
  });
}

export function createAdminIfscCode(
  accessToken: string,
  payload: CreateIfscCodeRequest,
): Promise<IfscCode> {
  return execute(accessToken, async (configuration) => {
    const response = await new AdminIFSCCodesApi(
      configuration,
    ).createAdminIfscCode(payload);
    return response.data;
  });
}

export function listPayments(accessToken: string): Promise<Payment[]> {
  return execute(accessToken, async (configuration) => {
    const response = await new PaymentsApi(configuration).getCustomerPayments();
    return response.data;
  });
}

export function createPayment(
  accessToken: string,
  payload: CreatePaymentRequest,
): Promise<Payment> {
  return execute(accessToken, async (configuration) => {
    const response = await new PaymentsApi(configuration).createPayment(
      payload,
    );
    return response.data;
  });
}

export function getAdminDashboardSummary(
  accessToken: string,
): Promise<AdminDashboardSummary> {
  return execute(accessToken, async (configuration) => {
    const response = await new AdminDashboardApi(
      configuration,
    ).getAdminDashboard();
    return response.data;
  });
}
