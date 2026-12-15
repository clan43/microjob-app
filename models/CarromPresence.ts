import { Schema, models, model } from "mongoose";

// Who is on the carrom page right now (the page pings every few seconds).
const CarromPresenceSchema = new Schema({
  userId: { type: String, required: true, unique: true },
  name: { type: String, default: "" },
  lastSeen: { type: Date, required: true },
  busy: { type: Boolean, default: false }, // in a match
  hidden: { type: Boolean, default: false }, // does not want to be listed or challenged
});
CarromPresenceSchema.index({ lastSeen: -1 });

export default models.CarromPresence || model("CarromPresence", CarromPresenceSchema);
