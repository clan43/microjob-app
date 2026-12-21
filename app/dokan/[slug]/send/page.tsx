import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { findReceivingShop } from "@/app/api/shop-inbox/_lib";
import SendClient from "./SendClient";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "ফাইল পাঠান", robots: { index: false, follow: false } };

export default async function SendPage({ params }: { params: Promise<{ slug: string }> }) {
  const shop = await findReceivingShop((await params).slug);
  if (!shop) notFound();
  return <SendClient slug={shop.slug} shopName={shop.name} />;
}
