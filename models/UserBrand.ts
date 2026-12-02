import { Schema, models, model } from "mongoose";

/**
 * One document per user: the brand this user applies to their OWN logged-in
 * screens and outputs once they hold a Branding Unlock subscription.
 *
 * This is deliberately separate from the global SiteSettings. Saved data is
 * never deleted when the subscription expires; callers simply stop applying it
 * while the user is not branding-unlocked (see app/api/_lib/brandingAccess.ts).
 */
const UserBrandSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },

    brandName: { type: String, default: "", trim: true, maxlength: 60 },
    tagline: { type: String, default: "", trim: true, maxlength: 120 },

    // Logo is uploaded through /api/user/brand/logo; never set from the brand PUT.
    logoUrl: { type: String, default: "", trim: true, maxlength: 600 },
    logoPublicId: { type: String, default: "", trim: true, maxlength: 240 },

    phone: { type: String, default: "", trim: true, maxlength: 20 },
    email: { type: String, default: "", trim: true, lowercase: true, maxlength: 120 },
    address: { type: String, default: "", trim: true, maxlength: 200 },
    website: { type: String, default: "", trim: true, maxlength: 200 },

    // #rrggbb or empty (empty = use the site's normal colours).
    primaryColor: { type: String, default: "", trim: true, maxlength: 7 },
    footerText: { type: String, default: "", trim: true, maxlength: 160 },

    // Step 4: on/off switches for the floating extras on this user's OWN screen.
    // true = shown (same as today). Applied only while Branding Unlock is active.
    showWhatsappBall: { type: Boolean, default: true },
    showAdminChatBall: { type: Boolean, default: true },
    showFooterCredit: { type: Boolean, default: true },
    showPopups: { type: Boolean, default: true },

    // Per-user dashboard welcome banner presentation.
    dashboardWelcomeText: { type: String, default: "", trim: true, maxlength: 100 },
    dashboardShowAdminMessage: { type: Boolean, default: true },
    dashboardBannerMode: {
      type: String,
      enum: ["features", "logo", "image-half", "image-full", "none"],
      default: "features",
    },
    dashboardBannerPosition: {
      type: String,
      enum: ["top", "bottom", "hidden"],
      default: "top",
    },
    dashboardSiteTheme: {
      type: String,
      enum: ["default", "blue", "green", "maroon", "purple", "black"],
      default: "default",
    },
    dashboardEyebrowText: { type: String, default: "", trim: true, maxlength: 60 },
    dashboardLeadText: { type: String, default: "", trim: true, maxlength: 240 },
    dashboardTheme: {
      type: String,
      enum: ["brown", "blue", "green", "black", "maroon", "purple"],
      default: "brown",
    },
    dashboardButton1Label: { type: String, default: "", trim: true, maxlength: 24 },
    dashboardButton1Type: {
      type: String,
      enum: ["default", "whatsapp", "phone", "page", "hide"],
      default: "default",
    },
    dashboardButton1Value: { type: String, default: "", trim: true, maxlength: 40 },
    dashboardButton2Label: { type: String, default: "", trim: true, maxlength: 24 },
    dashboardButton2Type: {
      type: String,
      enum: ["default", "whatsapp", "phone", "page", "hide"],
      default: "default",
    },
    dashboardButton2Value: { type: String, default: "", trim: true, maxlength: 40 },
    dashboardBannerImageUrl: { type: String, default: "", trim: true, maxlength: 700 },
    dashboardBannerImagePublicId: { type: String, default: "", trim: true, maxlength: 240 },

    // Public shop page (/dokan/<slug>). Off until the user switches it on; it is shown only while
    // Branding Unlock is active. shopSlug has no default on purpose: a unique+sparse index must
    // never see an empty string.
    shopEnabled: { type: Boolean, default: false },
    shopTheme: { type: String, enum: ["color", "light", "dark"], default: "color" },
    shopColor: { type: String, default: "", trim: true, maxlength: 7 },
    shopSlug: { type: String, trim: true, lowercase: true, maxlength: 30, unique: true, sparse: true },
    shopAbout: { type: String, default: "", trim: true, maxlength: 400 },
    shopOpenTime: { type: String, default: "", trim: true, maxlength: 5 },
    shopCloseTime: { type: String, default: "", trim: true, maxlength: 5 },
    shopOffDays: { type: [{ type: Number, min: 0, max: 6 }], default: [] },
    shopHours: { type: String, default: "", trim: true, maxlength: 80 },
    // Set only by an administrator (Admin > Public shops). While true the public page is hidden and the
    // owner cannot switch it back on. The page content itself is kept untouched.
    shopDisabledByAdmin: { type: Boolean, default: false },
    shopDisabledAt: { type: Date, default: null },
    shopDisabledBy: { type: String, default: "", trim: true, maxlength: 120 },
    shopDisabledReason: { type: String, default: "", trim: true, maxlength: 200 },
    shopServices: {
      type: [
        new Schema(
          {
            name: { type: String, required: true, trim: true, maxlength: 60 },
            price: { type: String, default: "", trim: true, maxlength: 30 },
          },
          { _id: false },
        ),
      ],
      default: [],
    },

    // Invoice look used when this user prints a customer invoice (applied only while Branding Unlock is active).
    invoiceStyle: { type: String, enum: ["classic", "modern", "minimal"], default: "classic" },
    invoicePaymentInfo: { type: String, default: "", trim: true, maxlength: 200 },
    invoiceTerms: { type: String, default: "", trim: true, maxlength: 300 },
    invoiceThanks: { type: String, default: "", trim: true, maxlength: 100 },

    // Step 6: per-user tool presentation preferences. These never change access,
    // route slugs, or whether a paid tool remains locked.
    toolPreferences: {
      type: [
        new Schema(
          {
            toolId: { type: String, required: true, trim: true, maxlength: 12 },
            customName: { type: String, default: "", trim: true, maxlength: 60 },
            hidden: { type: Boolean, default: false },
            order: { type: Number, default: 0, min: 0, max: 1000 },
          },
          { _id: false },
        ),
      ],
      default: [],
    },

    // Per-user names for the top navigation bar items (My Files, AI Editor, ...).
    // Text only: links, badges and paid locks are never affected.
    navLabels: {
      type: [
        new Schema(
          {
            navId: { type: String, required: true, trim: true, maxlength: 40 },
            customName: { type: String, default: "", trim: true, maxlength: 24 },
            hidden: { type: Boolean, default: false },
          },
          { _id: false },
        ),
      ],
      default: [],
    },
  },
  { timestamps: true },
);

// Later steps add more fields to this schema; keep dev hot-reload from serving a stale one.
if (process.env.NODE_ENV === "development") {
  delete (models as any).UserBrand;
}

const UserBrand = models.UserBrand || model("UserBrand", UserBrandSchema);

export default UserBrand;
