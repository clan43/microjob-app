import { Schema, models, model } from "mongoose";

/**
 * A public shop link that has been published once. It stays with that user for good, even after
 * they change or clear their link, so QR codes they printed can never open another shop.
 */
const ShopSlugClaimSchema = new Schema(
  {
    slug: { type: String, required: true, unique: true, trim: true, lowercase: true, maxlength: 30 },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  },
  { timestamps: true },
);

const ShopSlugClaim = models.ShopSlugClaim || model("ShopSlugClaim", ShopSlugClaimSchema);

export default ShopSlugClaim;
