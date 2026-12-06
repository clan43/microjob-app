import { Schema, model, models } from "mongoose";

/**
 * Single settings document ("global") that decides which Print Media templates
 * are Free and which are Premium.
 *
 * - overrides: templateId -> "free" | "premium" (an explicit admin choice for ONE template)
 * - premiumCategories: every template of these categories is Premium by default
 *   (so a newly added election poster is automatically Premium)
 */
const PrintMediaAccessSchema = new Schema(
  {
    key: { type: String, required: true, unique: true, default: "global" },
    overrides: { type: Schema.Types.Mixed, default: {} },
    premiumCategories: { type: [String], default: undefined },
    updatedBy: { type: String, default: "" },
  },
  { timestamps: true, minimize: false },
);

const PrintMediaAccess = models.PrintMediaAccess || model("PrintMediaAccess", PrintMediaAccessSchema);
export default PrintMediaAccess;
