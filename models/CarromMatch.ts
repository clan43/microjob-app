import { Schema, models, model } from "mongoose";

const CarromMatchSchema = new Schema({
  challengeId: { type: String, required: true, unique: true, index: true },
  player1Id: { type: String, required: true, index: true },
  player1Name: { type: String, default: "Player 1" },
  player2Id: { type: String, required: true, index: true },
  player2Name: { type: String, default: "Player 2" },
  version: { type: Number, default: 0 },
  status: { type: String, enum: ["active", "finished"], default: "active", index: true },
  state: { type: Schema.Types.Mixed, required: true },
  player1LastSeenAt: { type: Date, default: Date.now },
  player2LastSeenAt: { type: Date, default: Date.now },
  entryFee: { type: Number, default: 0 },
  pot: { type: Number, default: 0 },
  escrowStatus: { type: String, enum: ["none", "held", "settled"], default: "none" },
  finishReason: { type: String, default: "" },
  settledAt: { type: Date, default: null },
  lastShotAt: { type: Date, default: null },
  // the shot that is being played right now (so the opponent can watch it live); cleared when the shot is saved
  liveShot: { type: Schema.Types.Mixed, default: null },
  // the baseline position and live pull-back aim of the player lining up a shot (so the opponent sees the arrow)
  liveStriker: { type: Schema.Types.Mixed, default: null },
  createdAt: { type: Date, default: Date.now, expires: 21600 },
  updatedAt: { type: Date, default: Date.now },
});

export default models.CarromMatch || model("CarromMatch", CarromMatchSchema);
