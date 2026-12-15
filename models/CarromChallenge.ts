import { Schema, models, model } from "mongoose";

const CarromChallengeSchema = new Schema({
  fromId: { type: String, required: true, index: true },
  fromName: { type: String, default: "" },
  toId: { type: String, required: true, index: true },
  toName: { type: String, default: "" },
  status: { type: String, enum: ["pending", "starting", "accepted", "finished", "declined", "cancelled"], default: "pending" },
  matchId: { type: String, default: "" },
  // why a started match could not begin: "", "coins", "busy"
  failReason: { type: String, default: "" },
  failedSide: { type: String, default: "" },
  // old challenges are removed by MongoDB after one hour
  createdAt: { type: Date, default: Date.now, expires: 3600 },
});

export default models.CarromChallenge || model("CarromChallenge", CarromChallengeSchema);
