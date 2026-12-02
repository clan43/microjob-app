import { Schema, model, models } from "mongoose";

/** Append-only audit trail for user brand submissions and administrator review actions. */
const UserBrandReviewLogSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    adminId: { type: String, default: "" },
    adminEmail: { type: String, default: "", trim: true, lowercase: true },
    action: {
      type: String,
      enum: [
        "name_submitted",
        "logo_uploaded",
        "name_approved",
        "name_rejected",
        "logo_approved",
        "logo_rejected",
        "brand_removed",
      ],
      required: true,
    },
    brandName: { type: String, default: "", maxlength: 60 },
    note: { type: String, default: "", maxlength: 300 },
    ipAddress: { type: String, default: "", maxlength: 64 },
  },
  { timestamps: true },
);

UserBrandReviewLogSchema.index({ createdAt: -1 });

const UserBrandReviewLog = models.UserBrandReviewLog || model("UserBrandReviewLog", UserBrandReviewLogSchema);
export default UserBrandReviewLog;
