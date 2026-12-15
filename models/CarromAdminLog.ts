import { Schema, models, model } from "mongoose";

// What an admin did to a player's carrom coins / strikers (so it can be looked up later).
const CarromAdminLogSchema = new Schema(
  {
    userId: { type: String, required: true, index: true },
    by: { type: String, default: "" }, // admin email
    action: { type: String, required: true }, // add-coins | set-coins | set-strikers
    amount: { type: Number, default: 0 },
    balanceAfter: { type: Number, default: 0 },
    added: { type: [String], default: [] }, // strikers unlocked by this action
    removed: { type: [String], default: [] }, // strikers locked by this action
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

const CarromAdminLog = models.CarromAdminLog || model("CarromAdminLog", CarromAdminLogSchema);
export default CarromAdminLog;
