import { useEffect, useState } from "react";
import {
  DashboardUnavailableError,
  getDashboardMessage,
} from "../api/dashboardApi";

export type DashboardStatus = "loading" | "success" | "unavailable";

export function useDashboardMessage() {
  const [status, setStatus] = useState<DashboardStatus>("loading");
  const [message, setMessage] = useState<string | null>(null);
  const [requestId, setRequestId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    getDashboardMessage()
      .then((result) => {
        if (!active) return;
        setMessage(result.message);
        setRequestId(result.requestId);
        setStatus("success");
      })
      .catch((error: unknown) => {
        if (!active) return;
        const unavailable =
          error instanceof DashboardUnavailableError ? error : null;
        setRequestId(unavailable?.requestId ?? null);
        setStatus("unavailable");
      });

    return () => {
      active = false;
    };
  }, []);

  return { status, message, requestId };
}
