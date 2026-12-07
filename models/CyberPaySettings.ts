import { Schema, models, model } from "mongoose";

const CyberPaySettingsSchema = new Schema(
  {
    key: { type: String, required: true, unique: true, default: "primary" },
    baseUrl: { type: String, required: true, trim: true },
    apiKeyEncrypted: { type: Schema.Types.Mixed, default: null, select: false },
    enabled: { type: Boolean, default: false, index: true },
    updatedBy: { type: String, default: "" },
  },
  { timestamps: true, minimize: false },
);

if (process.env.NODE_ENV === "development") {
  delete (models as any).CyberPaySettings;
}

const CyberPaySettings = models.CyberPaySettings || model("CyberPaySettings", CyberPaySettingsSchema);
export default CyberPaySettings;
