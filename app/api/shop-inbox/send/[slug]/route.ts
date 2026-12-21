import { NextResponse } from "next/server";
import ShopInboxItem from "@/models/ShopInboxItem";
import { INBOX_EXTENSIONS, INBOX_KEEP_DAYS, INBOX_MAX_BYTES } from "@/app/_lib/shopInbox";
import { consumeBrandRateLimit, requestIp } from "@/app/api/_lib/brandSecurity";
import { findReceivingShop } from "../../_lib";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const OWNER_MAX_ITEMS = 150;
const OWNER_MAX_BYTES = 100 * 1024 * 1024;
const HOUR = 60 * 60 * 1000;

const fail = (message: string, status: number) => NextResponse.json({ success: false, message }, { status });

/** Decided from the file's first bytes, never from what the sender claims. Only these open inside the browser. */
function detectMime(buffer: Buffer): string {
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return "image/jpeg";
  if (buffer.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))) return "image/png";
  if (buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP") return "image/webp";
  if (buffer.toString("ascii", 0, 5) === "%PDF-") return "application/pdf";
  return "application/octet-stream";
}

/** Public (no login): a customer sends one file, or a note only. */
export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    if (Number(request.headers.get("content-length") || 0) > INBOX_MAX_BYTES + 64 * 1024) return fail("ফাইলটি ৪ MB-এর বেশি।", 413);
    const shop = await findReceivingShop((await params).slug);
    if (!shop) return fail("এই দোকানে এখন ফাইল পাঠানো যাচ্ছে না।", 404);

    const form = await request.formData();
    const text = (key: string, max: number) => String(form.get(key) || "").trim().slice(0, max);
    const file = form.get("file");
    const note = text("note", 500);
    const batchId = text("batchId", 40);
    if (!/^[a-zA-Z0-9-]{8,40}$/.test(batchId)) return fail("আবার চেষ্টা করুন।", 400);
    if (!(file instanceof File) && !note) return fail("ফাইল বাছাই করুন অথবা কিছু লিখুন।", 400);

    const ip = requestIp(request) || "unknown";
    for (const [key, limit] of [[`shop-inbox:ip:${ip}`, 60], [`shop-inbox:shop:${shop.ownerId}`, 300]] as const) {
      const rate = await consumeBrandRateLimit(key, limit, HOUR);
      if (rate.status === "limited") return fail("অনেক ফাইল পাঠানো হয়েছে। কিছুক্ষণ পরে চেষ্টা করুন।", 429);
      if (rate.status === "unavailable") return fail("একটু পরে আবার চেষ্টা করুন।", 503);
    }

    let data: Buffer | undefined;
    let fileName = "";
    let mimeType = "";
    if (file instanceof File) {
      fileName = file.name.replace(/[\\/\r\n\0"]/g, "_").trim().slice(-100) || "file";
      const extension = fileName.split(".").pop()?.toLowerCase() || "";
      if (!INBOX_EXTENSIONS.includes(extension)) return fail("এই ধরনের ফাইল পাঠানো যায় না।", 415);
      if (!file.size || file.size > INBOX_MAX_BYTES) return fail("ফাইলটি খালি অথবা ৪ MB-এর বেশি।", 413);
      data = Buffer.from(await file.arrayBuffer());
      mimeType = detectMime(data);
    }

    const [stored] = await ShopInboxItem.aggregate<{ count: number; bytes: number }>([
      { $match: { ownerId: new (await import("mongoose")).default.Types.ObjectId(shop.ownerId) } },
      { $group: { _id: null, count: { $sum: 1 }, bytes: { $sum: "$size" } } },
    ]);
    if (stored && (stored.count >= OWNER_MAX_ITEMS || stored.bytes + (data?.length || 0) > OWNER_MAX_BYTES)) {
      return fail("দোকানের ইনবক্স ভরে গেছে। দোকানদারকে পুরোনো ফাইল মুছতে বলুন।", 507);
    }

    await ShopInboxItem.create({
      ownerId: shop.ownerId,
      batchId,
      senderName: text("name", 60),
      senderPhone: text("phone", 20),
      note,
      fileName,
      mimeType,
      size: data?.length || 0,
      data,
      expiresAt: new Date(Date.now() + INBOX_KEEP_DAYS * 24 * HOUR),
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[shop-inbox] send failed:", error);
    return fail("পাঠানো যায়নি। আবার চেষ্টা করুন।", 500);
  }
}
