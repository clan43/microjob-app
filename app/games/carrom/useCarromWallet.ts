"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getClientAuthHeaders } from "@/lib/clientAuth";

export type WalletError = "login" | "coins" | "striker" | "active" | "server" | null;

/** the player's game coins, always as the server says */
export function useCarromWallet() {
  const [balance, setBalance] = useState<number | null>(null);
  const [activeMatch, setActiveMatch] = useState(false);
  /** the open match is a bot match (it can be closed by the player) */
  const [botMatch, setBotMatch] = useState(false);
  /** paid strikers usable now (null = not loaded yet) */
  const [strikers, setStrikers] = useState<string[] | null>(null);
  /** free matches left per paid striker, e.g. { diamond: 4 } */
  const [strikerUses, setStrikerUses] = useState<Record<string, number>>({});
  /** strikers unlocked by the admin (no limit) */
  const [unlimited, setUnlimited] = useState<string[]>([]);
  /** strikers already counted in the running match */
  const [matchStrikers, setMatchStrikers] = useState<string[]>([]);
  const [error, setError] = useState<WalletError>(null);
  const matchId = useRef("");
  const busy = useRef(false);

  const call = useCallback(async (body?: object) => {
    try {
      const response = await fetch("/api/games/carrom-wallet", {
        method: body ? "POST" : "GET",
        headers: { "Content-Type": "application/json", ...getClientAuthHeaders() },
        body: body ? JSON.stringify(body) : undefined,
        credentials: "include",
        cache: "no-store",
        keepalive: !!body,
      });
      const data = await response.json();
      if (typeof data.balance === "number") setBalance(data.balance);
      if (typeof data.activeMatch === "boolean") setActiveMatch(data.activeMatch);
      if (typeof data.botMatch === "boolean") setBotMatch(data.botMatch);
      if (Array.isArray(data.strikers)) setStrikers(data.strikers.filter((id: unknown): id is string => typeof id === "string"));
      if (data.strikerUses && typeof data.strikerUses === "object") setStrikerUses(data.strikerUses as Record<string, number>);
      if (Array.isArray(data.unlimited)) setUnlimited(data.unlimited as string[]);
      if (Array.isArray(data.matchStrikers)) setMatchStrikers(data.matchStrikers as string[]);
      setError(data.success ? null : data.reason === "login" || data.reason === "coins" || data.reason === "striker" || data.reason === "active" ? data.reason : "server");
      return data as { success: boolean; matchId?: string };
    } catch {
      setError("server");
      return { success: false as const, matchId: undefined };
    }
  }, []);

  useEffect(() => {
    void call();
  }, [call]);

  // the admin may give coins or strikers from another tab: look again when this tab is shown
  useEffect(() => {
    const onShow = () => {
      if (document.visibilityState === "visible" && !busy.current && !matchId.current) void call();
    };
    document.addEventListener("visibilitychange", onShow);
    return () => document.removeEventListener("visibilitychange", onShow);
  }, [call]);

  /** pays the entry fee; false = the match must not start */
  const refresh = useCallback(() => call(), [call]);

  const payEntry = useCallback(async () => {
    if (busy.current) return false;
    busy.current = true;
    const data = await call({ action: "start" });
    busy.current = false;
    if (data.success) matchId.current = data.matchId ?? "";
    return data.success;
  }, [call]);

  /** call on a shot with a paid striker; the server counts it once per match */
  const markStriker = useCallback(
    (striker: string) => {
      if (matchId.current) void call({ action: "use", matchId: matchId.current, striker });
    },
    [call],
  );

  const finish = useCallback(
    (winner: "you" | "bot" | null) => {
      if (!matchId.current) return;
      void call({ action: "finish", matchId: matchId.current, winner });
      matchId.current = "";
    },
    [call],
  );

  /** give up the open bot match (also one left over from before a reload) */
  const abandon = useCallback(async () => {
    matchId.current = "";
    await call({ action: "abandon" });
  }, [call]);

  return { abandon, botMatch, balance, activeMatch, strikers, strikerUses, unlimited, matchStrikers, error, refresh, payEntry, markStriker, finish };
}
