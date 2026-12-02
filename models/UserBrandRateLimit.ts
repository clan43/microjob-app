import { Schema, model, models } from "mongoose";

/** Small TTL-backed counter used only for branding submission endpoints. */
const UserBrandRateLimitSchema = new Schema(
  {
    key: { type: String, required: true, unique: true, trim: true },
    count: { type: Number, required: true, default: 0, min: 0 },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true },
);

UserBrandRateLimitSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
const UserBrandRateLimit = models.UserBrandRateLimit || model("UserBrandRateLimit", UserBrandRateLimitSchema);
export default UserBrandRateLimit;
