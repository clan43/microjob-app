import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import ShopInboxItem from "@/models/ShopInboxItem";
import { requireToolAccess } from "@/app/api/_lib/requireActiveSubscription";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };
const notFound = () => NextResponse.json({ success: false, message: "ফাইলটি পাওয়া যায়নি।" }, { status: 404 });

/** File contents, for the owner only. */
export async function GET(request: Request, { params }: Context) {
  const access = await requireToolAccess(request);
  if (!access.ok) return access.response;
  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) return notFound();
  await connectDB();
  const item = await ShopInboxItem.findOne({ _id: id, ownerId: access.userId }).select("+data fileName mimeType");
  if (!item?.data?.length) return notFound();
  const inline = item.mimeType !== "application/octet-stream";
  return new NextResponse(new Uint8Array(item.data), {
    headers: {
      "Content-Type": item.mimeType,
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename*=UTF-8\'\'${encodeURIComponent(item.fileName)}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function DELETE(request: Request, { params }: Context) {
  const access = await requireToolAccess(request);
  if (!access.ok) return access.response;
  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) return notFound();
  await connectDB();
  await ShopInboxItem.deleteOne({ _id: id, ownerId: access.userId });
  return NextResponse.json({ success: true });
}
