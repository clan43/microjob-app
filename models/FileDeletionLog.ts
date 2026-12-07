import { Schema, model, models, type Model } from "mongoose";

/**
 * One row per deleted user file/image, so the admin can reconcile
 * "generated = deleted by user + deleted by auto-cleanup + still saved".
 *  - by "user": the customer pressed delete themselves
 *  - by "cron": the daily 30-day cleanup removed it
 * Rows are kept for 400 days (the generation log itself only lives 60 days).
 */
const FileDeletionLogSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, required: true },
    by: { type: String, enum: ["user", "cron"], required: true },
    // aiGenerations / userFiles / scannedDocuments / savedForms
    kind: { type: String, default: "", trim: true },
    fileCreatedAt: { type: Date, default: null },
    createdAt: { type: Date, default: () => new Date() },
  },
  { collection: "file_deletion_logs", versionKey: false },
);

FileDeletionLogSchema.index({ userId: 1, by: 1, createdAt: -1 });
FileDeletionLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 400 });

const FileDeletionLog: Model<any> = models.FileDeletionLog || model("FileDeletionLog", FileDeletionLogSchema);
export default FileDeletionLog;
