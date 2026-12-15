import { Schema, models, model } from "mongoose";

// One document per game bot (key "carrom"): the admin-editable bot settings plus simple win counters
// that help the admin judge whether the bot is too strong or too weak.
const GameBotSettingsSchema = new Schema(
  {
    key: { type: String, required: true, unique: true, default: "carrom" },
    config: { type: Schema.Types.Mixed, default: {} },
    stats: { type: Schema.Types.Mixed, default: { boards: 0, botWins: 0, humanWins: 0 } },
    updatedBy: { type: String, default: "" },
  },
  { timestamps: true, minimize: false },
);

if (process.env.NODE_ENV === "development") {
  delete (models as any).GameBotSettings;
}

const GameBotSettings = models.GameBotSettings || model("GameBotSettings", GameBotSettingsSchema);
export default GameBotSettings;
