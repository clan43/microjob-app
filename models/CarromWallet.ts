import mongoose, { Schema, models, model } from "mongoose";

// Game coins of one player (not real money). userId is a string so the env admin works too.
const CarromWalletSchema = new Schema(
  {
    userId: { type: String, required: true, unique: true },
    balance: { type: Number, required: true, min: 0 },
    /** the match whose entry fee was paid and which has not been settled yet */
    openMatch: { type: String, default: "" },
    /** online head-to-head match holding this player's game-coin entry fee */
    onlineMatch: { type: String, default: "" },
    onlineMatchAt: { type: Date, default: null },
    refilledAt: { type: Date, default: null },
    /** paid strikers unlocked for this player by the admin: no match limit until locked again */
    strikers: { type: [String], default: [] },
    /** free matches already used per paid striker, e.g. { diamond: 2 }. Missing = 0 */
    trialUsed: { type: Schema.Types.Mixed, default: {} },
    /** strikers already counted in the open match (switching back and forth costs nothing more) */
    matchStrikers: { type: [String], default: [] },
  },
  { timestamps: true, minimize: false },
);

// a dev server that was started before the "strikers" field existed still holds the old model: replace it
if (models.CarromWallet && (!models.CarromWallet.schema.path("strikers") || !models.CarromWallet.schema.path("trialUsed") || !models.CarromWallet.schema.path("matchStrikers") || !models.CarromWallet.schema.path("onlineMatch") || !models.CarromWallet.schema.path("onlineMatchAt"))) mongoose.deleteModel("CarromWallet");
const CarromWallet = models.CarromWallet || model("CarromWallet", CarromWalletSchema);
export default CarromWallet;
