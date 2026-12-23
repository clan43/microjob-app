import mongoose, { Model, Schema } from "mongoose";

/** প্রত্যেক ব্যবহারকারীর স্থায়ী স্ক্যানার কোড। একবার তৈরি হলে বদলায় না, তাই ছাপানো QR সবসময় চলে। */
export interface IScannerCode {
  userId: mongoose.Types.ObjectId;
  code: string;
}

const ScannerCodeSchema = new Schema<IScannerCode>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    code: { type: String, required: true, unique: true },
  },
  { timestamps: true, collection: "scanner_codes" },
);

const ScannerCode: Model<IScannerCode> =
  mongoose.models.ScannerCode || mongoose.model<IScannerCode>("ScannerCode", ScannerCodeSchema);

export default ScannerCode;
