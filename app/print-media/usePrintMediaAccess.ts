"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { getClientAuthHeaders } from "@/lib/clientAuth";

type AccessState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; premiumIds: number[]; canUsePremium: boolean };

/**
 * Asks the server which Print Media templates are Premium and whether this account
 * may open them. The server decides; this hook only reports the answer.
 */
export function usePrintMediaAccess() {
  const [state, setState] = useState<AccessState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setState({ status: "loading" });
    fetch("/api/print-media/access", {
      credentials: "include",
      cache: "no-store",
      headers: getClientAuthHeaders(),
    })
      .then(async (response) => {
        const data = await response.json().catch(() => ({}));
        if (!active) return;
        if (response.ok && data?.success === true && Array.isArray(data.premiumIds)) {
          setState({
            status: "ready",
            premiumIds: data.premiumIds.filter((id: unknown): id is number => Number.isInteger(id)),
            canUsePremium: data.canUsePremium === true,
          });
        } else {
          setState({ status: "error" });
        }
      })
      .catch(() => {
        if (active) setState({ status: "error" });
      });
    return () => {
      active = false;
    };
  }, [attempt]);

  const premiumSet = useMemo(
    () => new Set(state.status === "ready" ? state.premiumIds : []),
    [state],
  );

  const retry = useCallback(() => setAttempt((value) => value + 1), []);
  const isPremium = useCallback((templateId: number) => premiumSet.has(templateId), [premiumSet]);

  return {
    status: state.status,
    ready: state.status === "ready",
    canUsePremium: state.status === "ready" && state.canUsePremium,
    isPremium,
    premiumCount: premiumSet.size,
    retry,
  };
}
