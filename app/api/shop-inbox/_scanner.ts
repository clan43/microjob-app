import { randomBytes } from "crypto";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import ScannerCode from "@/models/ScannerCode";
import Subscription from "@/models/Subscription";
import User from "@/models/User";
import { hasActiveSubscription } from "@/app/api/_lib/requireActiveSubscription";

/** সবার স্ক্যানারে একই নাম। নিজের দোকানের নাম শুধু ব্র্যান্ডিং প্যাকেজে। */
export const STANDARD_SCANNER_NAME = "SebaLagbe.com";

/** দোকানের লিংকে "_" দেওয়া যায় না, তাই এই কোড কোনো দোকানের লিংকের সাথে মিলবে না। */
const PREFIX = "q_";
export const isScannerCode = (value: string) => /^q_[a-f0-9]{12}$/.test(value);

/**
 * আগে কোড থাকলে সেটাই (মেয়াদ শেষ হলেও)। না থাকলে, যে অন্তত একবার প্যাকেজ কিনেছে
 * বা এখন যার অ্যাক্সেস আছে, তার জন্য নতুন কোড তৈরি হয়।
 */
export async function getScannerCode(userId: string): Promise<string> {
  if (!mongoose.isValidObjectId(userId)) return "";
  await connectDB();
  const existing = await ScannerCode.findOne({ userId }).lean<{ code: string }>();
  if (existing) return existing.code;

  const eligible =
    (await hasActiveSubscription(userId)) ||
    Boolean(await Subscription.exists({ userId, paymentStatus: "COMPLETED", isAddon: { $ne: true } }));
  if (!eligible) return "";

  // একসাথে দুটো অনুরোধ এলেও যেন একটাই কোড থাকে।
  const doc = await ScannerCode.findOneAndUpdate(
    { userId },
    { $setOnInsert: { userId, code: PREFIX + randomBytes(6).toString("hex") } },
    { upsert: true, new: true },
  ).lean<{ code: string }>();
  return doc?.code || "";
}

/** QR স্ক্যান করা গ্রাহকের জন্য: কোডের মালিক কে। ব্যান করা অ্যাকাউন্টে ফাইল যায় না। */
export async function findScannerOwner(code: string): Promise<string> {
  if (!isScannerCode(code)) return "";
  await connectDB();
  const doc = await ScannerCode.findOne({ code }).lean<{ userId: unknown }>();
  if (!doc) return "";
  const user = await User.findById(String(doc.userId)).select("isBanned role").lean<{ isBanned?: boolean; role?: string }>();
  if (!user || (user.isBanned === true && user.role !== "admin")) return "";
  return String(doc.userId);
}
