import { Configuration } from "./generated/configuration";
import { PublicDashboardApi } from "./generated/api/public-dashboard-api";
import type { AxiosError, AxiosResponse } from "axios";

export interface DashboardResponse {
  message: string;
  requestId: string | null;
}

export class DashboardUnavailableError extends Error {
  constructor(public readonly requestId: string) {
    super("dashboard-unavailable");
    this.name = "DashboardUnavailableError";
  }
}

function createRequestId(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  return `gx-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function gatewayBaseUrl(): string {
  const baseUrl = import.meta.env.VITE_GATEWAY_BASE_URL;
  if (!baseUrl) throw new Error("VITE_GATEWAY_BASE_URL is required");
  return baseUrl.replace(/\/+$/, "");
}

export async function getDashboardMessage(): Promise<DashboardResponse> {
  const requestId = createRequestId();
  const startedAt = performance.now();
  const gatewayUrl = gatewayBaseUrl();
  const api = new PublicDashboardApi(
    new Configuration({ basePath: gatewayUrl }),
  );

  try {
    const response = await api.getDashboardMessage({
      headers: { "X-Request-ID": requestId, Accept: "application/json" },
    });
    const duration = Math.round(performance.now() - startedAt);
    const responseRequestId = response.headers?.["x-request-id"] ?? requestId;
    console.info(
      JSON.stringify({
        timestamp: new Date().toISOString(),
        level: "INFO",
        service: "gx-bank-ui",
        "request-id": requestId,
        "user-id": "anonymous",
        component: "DashboardApi",
        event: "dashboard_message_loaded",
        status: response.status,
        "duration-ms": duration,
        message: "Dashboard message loaded",
      }),
    );
    return {
      message: response.data.dashboardMessage,
      requestId: responseRequestId,
    };
  } catch (error) {
    const axiosError = error as AxiosError;
    const response = axiosError.response as AxiosResponse | undefined;
    const duration = Math.round(performance.now() - startedAt);
    const responseRequestId = response?.headers?.["x-request-id"] ?? requestId;
    console.error(
      JSON.stringify({
        timestamp: new Date().toISOString(),
        level: "ERROR",
        service: "gx-bank-ui",
        "request-id": requestId,
        "user-id": "anonymous",
        component: "DashboardApi",
        event: "dashboard_message_unavailable",
        status: response?.status ?? 0,
        "duration-ms": duration,
        message: "Dashboard message unavailable",
      }),
    );
    throw new DashboardUnavailableError(responseRequestId);
  }
}
