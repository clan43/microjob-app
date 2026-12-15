"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getClientAuthHeaders } from "@/lib/clientAuth";

export type LobbyPlayer = { id: string; name: string; busy: boolean };
/** a search result: a player who is online on the site (onCarrom = already on the carrom page) */
export type FoundPlayer = LobbyPlayer & { onCarrom: boolean };
export type Incoming = { id: string; name: string };
export type Outgoing = {
  id: string;
  name: string;
  status: "pending" | "starting" | "accepted" | "declined" | "cancelled";
  matchId?: string;
  failReason?: "" | "coins" | "busy";
  failedSide?: "" | "from" | "to";
};
export type AcceptedMatch = { id: string; opponentName: string };

const PING_MS = 4000;

/** The live player list, invitations and accepted online-match ticket. */
export function useCarromLobby(isBusy: () => boolean) {
  const [players, setPlayers] = useState<LobbyPlayer[]>([]);
  const [incoming, setIncoming] = useState<Incoming | null>(null);
  const [outgoing, setOutgoing] = useState<Outgoing | null>(null);
  const [acceptedMatch, setAcceptedMatch] = useState<AcceptedMatch | null>(null);
  const [hidden, setHidden] = useState(false);
  /** the last thing that went wrong with a challenge, for a clear message (null = nothing) */
  const [notice, setNotice] = useState<string | null>(null);
  const busyRef = useRef(isBusy);
  busyRef.current = isBusy;

  const call = useCallback(async (body: object) => {
    try {
      const response = await fetch("/api/games/carrom-lobby", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getClientAuthHeaders() },
        body: JSON.stringify(body),
        credentials: "include",
        cache: "no-store",
      });
      return await response.json();
    } catch {
      return { success: false };
    }
  }, []);

  const refresh = useCallback(async () => {
    const data = await call({ action: "ping", busy: busyRef.current() });
    if (!data.success) return;
    setPlayers(data.players ?? []);
    setIncoming(data.incoming ?? null);
    setOutgoing(data.outgoing ?? null);
    setHidden(!!data.hidden);
    const acceptedTicket =
      // a match that is still running always wins: this is the way back after a reload or a long break
      data.runningMatch?.id
        ? { id: data.runningMatch.id, opponentName: data.runningMatch.opponentName || "Player" }
        : data.outgoing?.status === "accepted" && typeof data.outgoing.matchId === "string" && data.outgoing.matchId
        ? { id: data.outgoing.matchId, opponentName: data.outgoing.name || "Player" }
        : data.acceptedIncoming?.id
          ? { id: data.acceptedIncoming.id, opponentName: data.acceptedIncoming.opponentName || "Player" }
          : null;
    if (acceptedTicket) {
      setAcceptedMatch((current) => (current?.id === acceptedTicket.id ? current : acceptedTicket));
    }
  }, [call]);

  useEffect(() => {
    const tick = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    tick();
    const id = window.setInterval(tick, PING_MS);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [refresh]);

  const act = useCallback(
    async (body: object) => {
      const data = await call(body);
      await refresh();
      return !!data.success;
    },
    [call, refresh],
  );

  const respond = useCallback(
    async (id: string, accept: boolean) => {
      const opponentName = incoming?.name || "Player";
      setIncoming(null);
      const data = await call({ action: "respond", id, accept });
      if (data.success && accept && typeof data.matchId === "string" && data.matchId) {
        setAcceptedMatch({ id: data.matchId, opponentName });
      } else if (!data.success && accept) {
        setNotice(typeof data.reason === "string" ? data.reason : "gone");
      }
      await refresh();
      return !!data.success;
    },
    [call, incoming?.name, refresh],
  );

  const clearAcceptedMatch = useCallback(() => setAcceptedMatch(null), []);
  const clearNotice = useCallback(() => setNotice(null), []);
  const challenge = useCallback(
    async (to: string) => {
      const data = await call({ action: "challenge", to });
      if (!data.success) setNotice(typeof data.reason === "string" ? data.reason : "gone");
      await refresh();
      return !!data.success;
    },
    [call, refresh],
  );
  /** online players whose name contains the text (hidden players are never found) */
  const search = useCallback(
    async (q: string): Promise<FoundPlayer[] | null> => {
      const data = await call({ action: "search", q });
      return data.success && Array.isArray(data.players) ? (data.players as FoundPlayer[]) : null;
    },
    [call],
  );
  /** challenge a player found by search (the id is a user id, not a list id) */
  const challengeUser = useCallback(
    async (to: string) => {
      const data = await call({ action: "challenge-user", to });
      if (!data.success) setNotice(typeof data.reason === "string" ? data.reason : "gone");
      await refresh();
      return !!data.success;
    },
    [call, refresh],
  );
  const cancel = useCallback((id: string) => act({ action: "cancel", id }), [act]);
  const setVisible = useCallback((visible: boolean) => act({ action: "hide", hidden: !visible }), [act]);

  return {
    players,
    incoming,
    outgoing,
    acceptedMatch,
    clearAcceptedMatch,
    hidden,
    notice,
    clearNotice,
    challenge,
    challengeUser,
    search,
    respond,
    cancel,
    setVisible,
  };
}
