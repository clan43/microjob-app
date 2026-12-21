import mongoose, { Model, Schema } from "mongoose";

/** One file (or a note-only message) a customer sent to a branded shop. Removed automatically after expiresAt. */
export interface IShopInboxItem {
  ownerId: mongoose.Types.ObjectId;
  batchId: string;
  senderName: string;
  senderPhone: string;
  note: string;
  fileName: string;
  mimeType: string;
  size: number;
  data?: Buffer;
  expiresAt: Date;
  createdAt: Date;
}

const ShopInboxItemSchema = new Schema<IShopInboxItem>(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    batchId: { type: String, required: true },
    senderName: { type: String, default: "", maxlength: 60 },
    senderPhone: { type: String, default: "", maxlength: 20 },
    note: { type: String, default: "", maxlength: 500 },
    fileName: { type: String, default: "", maxlength: 120 },
    mimeType: { type: String, default: "" },
    size: { type: Number, default: 0 },
    data: { type: Buffer, select: false },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true, collection: "shop_inbox_items" },
);
ShopInboxItemSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const ShopInboxItem: Model<IShopInboxItem> =
  mongoose.models.ShopInboxItem || mongoose.model<IShopInboxItem>("ShopInboxItem", ShopInboxItemSchema);

export default ShopInboxItem;
