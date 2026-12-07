import mongoose from "mongoose";
import FileDeletionLog from "@/models/FileDeletionLog";
import AIGeneration from "@/models/AIGeneration";
import ScannedDocument from "@/models/ScannedDocument";
import SavedForm from "@/models/SavedForm";
import GenerationLog from "@/models/GenerationLog";

export type DeletionBy = "user" | "cron";
export type DeletionKind = "aiGenerations" | "userFiles" | "scannedDocuments" | "savedForms";

type Entry = { userId: unknown; kind: DeletionKind; fileCreatedAt?: unknown };

function toObjectId(value: unknown) {
  const text = String(value || "");
  return mongoose.isValidObjectId(text) ? new mongoose.Types.ObjectId(text) : null;
}

/** Best-effort: a tracking failure must NEVER block or fail an actual delete. */
export async function recordFileDeletions(by: DeletionBy, entries: Entry[]) {
  try {
    const now = new Date();
    const rows = entries
      .map((entry) => {
        const userId = toObjectId(entry.userId);
        if (!userId) return null;
        const created = entry.fileCreatedAt ? new Date(entry.fileCreatedAt as any) : null;
        return {
          userId,
          by,
          kind: entry.kind,
          fileCreatedAt: created && !Number.isNaN(created.getTime()) ? created : null,
          createdAt: now,
        };
      })
      .filter(Boolean) as any[];
    if (rows.length) await FileDeletionLog.insertMany(rows, { ordered: false });
  } catch (error) {
    console.warn("[file-deletion-tracking] could not record deletion:", error);
  }
}

export type DeletionStats = { userDeleted: number; autoDeleted: number; remaining: number };

/**
 * Deleted counts for each user inside [from, to], plus the files still saved right now.
 * Used by the admin pages so generated = userDeleted + autoDeleted + remaining can be checked.
 */
export async function getDeletionStats(
  requests: Array<{ key: string; userId: unknown; from: Date; to: Date }>,
): Promise<Map<string, DeletionStats>> {
  const result = new Map<string, DeletionStats>();
  await Promise.all(
    requests.map(async (req) => {
      const userId = toObjectId(req.userId);
      if (!userId) return;
      try {
        const [userDeleted, autoDeleted, gens, scans, forms, userFiles] = await Promise.all([
          FileDeletionLog.countDocuments({ userId, by: "user", createdAt: { $gte: req.from, $lte: req.to } }),
          FileDeletionLog.countDocuments({ userId, by: "cron", createdAt: { $gte: req.from, $lte: req.to } }),
          AIGeneration.countDocuments({ userId }),
          ScannedDocument.countDocuments({ userId }),
          SavedForm.countDocuments({ userId: String(userId) }),
          mongoose.connection.collection("userfiles").countDocuments({ userId }),
        ]);
        result.set(req.key, { userDeleted, autoDeleted, remaining: gens + scans + forms + userFiles });
      } catch {
        /* leave this key out; the UI shows "—" */
      }
    }),
  );
  return result;
}

export type UserFileFlow = {
  /** Successful generations in the last 60 days (GenerationLog is auto-cleared after 60 days). */
  generated: number;
  userDeleted: number;
  autoDeleted: number;
  remaining: number;
  /** When the first deletion was recorded; older deletes were never tracked. */
  trackingSince: string | null;
};

/** All-time deletion counts for one user (log lives 400 days), generated = last 60 days. */
export async function getUserFileFlow(userIdValue: unknown): Promise<UserFileFlow | null> {
  const userId = toObjectId(userIdValue);
  if (!userId) return null;
  try {
    const since = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000);
    const [generated, userDeleted, autoDeleted, firstLog, gens, scans, forms, userFiles] = await Promise.all([
      GenerationLog.countDocuments({ userId, outcome: "allowed", success: { $ne: false }, createdAt: { $gte: since } }),
      FileDeletionLog.countDocuments({ userId, by: "user" }),
      FileDeletionLog.countDocuments({ userId, by: "cron" }),
      FileDeletionLog.findOne({ userId }).sort({ createdAt: 1 }).select("createdAt").lean(),
      AIGeneration.countDocuments({ userId }),
      ScannedDocument.countDocuments({ userId }),
      SavedForm.countDocuments({ userId: String(userId) }),
      mongoose.connection.collection("userfiles").countDocuments({ userId }),
    ]);
    const first = (firstLog as any)?.createdAt;
    return {
      generated,
      userDeleted,
      autoDeleted,
      remaining: gens + scans + forms + userFiles,
      trackingSince: first ? new Date(first).toISOString() : null,
    };
  } catch {
    return null;
  }
}
