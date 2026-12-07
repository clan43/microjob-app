"use client";

import { useEffect, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { getClientAuthHeaders } from "@/lib/clientAuth";

export type FileFlow = {
  generated: number;
  userDeleted: number;
  autoDeleted: number;
  remaining: number;
  trackingSince: string | null;
};

const n = (v: number) => Number(v || 0).toLocaleString("en-BD");

function sinceLabel(value: string | null) {
  if (!value) return "No deletions recorded yet";
  return `Tracking since ${new Date(value).toLocaleDateString("en-GB", { timeZone: "Asia/Dhaka", day: "2-digit", month: "short", year: "numeric" })}`;
}

/** Generated vs deleted by user vs auto-deleted vs still saved. */
export function FileFlowCard({ flow, loading = false, className = "" }: { flow: FileFlow | null; loading?: boolean; className?: string }) {
  const cells: [string, number][] = flow
    ? [
        ["Generated (last 60 days)", flow.generated],
        ["Deleted by user", flow.userDeleted],
        ["Auto-deleted (30 days)", flow.autoDeleted],
        ["Still saved", flow.remaining],
      ]
    : [];
  return (
    <div className={`rounded-xl border border-[#E3D6B8] bg-[#FFFDF6] p-3 ${className}`}>
      <div className="text-sm font-semibold text-[#3B2F1E]">Files: generated, deleted, saved</div>
      {loading ? (
        <div className="py-3 text-center"><LoaderCircle className="mx-auto animate-spin" size={16} /></div>
      ) : !flow ? (
        <p className="mt-2 text-xs text-[#7A6A50]">Could not load file counts.</p>
      ) : (
        <>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {cells.map(([label, value]) => (
              <div key={label} className="rounded-lg border border-[#E3D6B8] bg-white px-3 py-2">
                <div className="text-[11px] font-medium text-[#7A6A50]">{label}</div>
                <div className="mt-0.5 text-lg font-semibold tabular-nums text-[#3B2F1E]">{n(value)}</div>
              </div>
            ))}
          </div>
          <p className="mt-2 text-[11px] leading-4 text-[#7A6A50]">
            {sinceLabel(flow.trackingSince)}. Deletions before tracking started are not counted. "Still saved" also includes AI edits, scans, forms and other saved files, so it can exceed "Generated".
          </p>
        </>
      )}
    </div>
  );
}

/** Fetches the counts for one user, for places that don't already receive them. */
export function UserFileFlowCard({ userId, className = "" }: { userId: string; className?: string }) {
  const [flow, setFlow] = useState<FileFlow | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setFlow(null);
    (async () => {
      try {
        const res = await fetch(`/api/admin/users/${encodeURIComponent(userId)}/file-activity`, {
          headers: getClientAuthHeaders(),
          cache: "no-store",
        });
        const json = await res.json();
        if (alive && json?.success) setFlow(json.flow || null);
      } catch {
        /* card shows "Could not load" */
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [userId]);

  return <FileFlowCard flow={flow} loading={loading} className={className} />;
}
