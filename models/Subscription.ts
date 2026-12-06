import mongoose, { Schema, models, model, Types } from "mongoose";

const SubscriptionSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    planId: {
      type: String,
      required: true,
      trim: true,
      maxlength: 64,
    },

    // Exact duration snapshot captured when checkout starts. Historical orders
    // keep their original duration even if an administrator later edits a plan.
    planDays: {
      type: Number,
      min: 0,
      default: 0,
    },

    planName: {
      type: String,
      required: true,
    },

    // Snapshot of the plan's "Branding Unlock" flag taken when the order is
    // created, so later admin edits to a plan never change what a customer who
    // already paid received. Records created before this field existed are false.
    brandingUnlocked: {
      type: Boolean,
      default: false,
      index: true,
    },

    // Snapshot of the plan's unlocked features (see app/_lib/subscriptionFeatures.ts),
    // taken when the order is created. featuresSnapshot is true only for records
    // created with this snapshot; older records (no snapshot) are treated as the
    // legacy "all tools" set, so no existing customer loses access.
    features: {
      type: [String],
      default: undefined,
    },

    featuresSnapshot: {
      type: Boolean,
      default: false,
    },

    // True when this order is an add-on pack (e.g. Print Media Premium). Add-ons add
    // their own features and have their own expiry, but never count as base access
    // and are never stacked onto (or under) a normal plan. Older records are false.
    isAddon: {
      type: Boolean,
      default: false,
      index: true,
    },

    months: {
      type: Number,
      required: true,
      min: 1,
    },

    amount: {
      type: Number,
      required: true,
      min: 0,
    },

    invoiceId: {
      type: String,
      default: "",
      index: true,
      sparse: true,
    },

    paymentProvider: {
      type: String,
      default: "",
      trim: true,
      index: true,
    },

    // PipraPay V2 may return invoice_id separately from pp_id.
    providerInvoiceId: {
      type: String,
      default: "",
      trim: true,
      index: true,
    },

    transactionId: {
      type: String,
      default: "",
    },

    paymentMethod: {
      type: String,
      default: "",
      trim: true,
    },

    // Sender details are provided by the user and must be checked by an admin.
    senderNumber: {
      type: String,
      default: "",
      trim: true,
    },

    submittedAt: {
      type: Date,
      default: null,
      index: true,
    },

    // Separate normalized value provides a race-safe duplicate TrxID constraint.
    // Records created before this field existed are ignored by the sparse index.
    transactionIdKey: {
      type: String,
      default: undefined,
      unique: true,
      sparse: true,
      select: false,
    },

    reviewStatus: {
      type: String,
      enum: ["PENDING", "APPROVED", "REJECTED"],
      default: "PENDING",
      index: true,
    },

    reviewedAt: {
      type: Date,
      default: null,
    },

    reviewedBy: {
      type: String,
      default: "",
      trim: true,
    },

    reviewNote: {
      type: String,
      default: "",
      trim: true,
      maxlength: 500,
    },

    paymentStatus: {
      type: String,
      enum: ["PENDING", "COMPLETED", "ERROR", "CANCELLED", "REJECTED"],
      default: "PENDING",
      index: true,
    },

    accessStatus: {
      type: String,
      enum: ["PENDING", "ACTIVE", "EXPIRED", "CANCELLED"],
      default: "PENDING",
      index: true,
    },

    startedAt: {
      type: Date,
      default: null,
    },

    expiresAt: {
      type: Date,
      default: null,
      index: true,
    },

    // Expiry e-mails (see app/api/cron/expiry-notices). Each is set once so a user is never mailed twice.
    expiryWarningSentAt: {
      type: Date,
      default: null,
    },

    expiredNoticeSentAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

// Admin overview/insights group payments by date and filter by status + expiry.
SubscriptionSchema.index({ createdAt: -1 });
SubscriptionSchema.index({ paymentStatus: 1, accessStatus: 1, expiresAt: 1 });

if (process.env.NODE_ENV === "development") {
  delete (models as any).Subscription;
}

const Subscription =
  models.Subscription || model("Subscription", SubscriptionSchema);

export default Subscription;
