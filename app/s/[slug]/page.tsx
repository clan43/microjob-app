import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connectDB } from "@/lib/db";
import UserBrand from "@/models/UserBrand";
import { getBrandingAccess } from "@/app/api/_lib/brandingAccess";
import { cleanShopSlug, normalizeShop, whatsappDigits } from "@/app/_lib/userBrandShop";

/**
 * A Branding Unlock user's public shop page: their own name, logo, services and contact buttons.
 * Visible only while the user switched it on AND the Branding Unlock package is running.
 * Anyone can open it (no login), so it shows only what the user chose to publish, and is not indexed by search engines.
 */
export const dynamic = "force-dynamic";

type PageProps = { params: Promise<{ slug: string }> };

async function loadShop(rawSlug: string) {
  const slug = cleanShopSlug(rawSlug);
  if (!slug || slug.length > 30) return null;
  await connectDB();
  const doc: any = await UserBrand.findOne({ shopSlug: slug, shopEnabled: true }).lean();
  if (!doc || !String(doc.brandName || "").trim()) return null;
  const access = await getBrandingAccess(String(doc.userId));
  if (!access.unlocked) return null;
  return { doc, shop: normalizeShop(doc) };
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const found = await loadShop(slug);
  if (!found) return { title: "Not found", robots: { index: false, follow: false } };
  const name = String(found.doc.brandName).trim();
  const description = String(found.doc.tagline || found.shop.about || "").slice(0, 160);
  return {
    title: name,
    description: description || undefined,
    robots: { index: false, follow: false },
  };
}

const HEX = /^#[0-9a-f]{6}$/i;

function readableOn(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const luminance = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return luminance > 0.62 ? "#111827" : "#ffffff";
}

function safeHttpUrl(value: string): string {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : "";
  } catch {
    return "";
  }
}

export default async function ShopPage({ params }: PageProps) {
  const { slug } = await params;
  const found = await loadShop(slug);
  if (!found) notFound();
  const { doc, shop } = found;

  const name = String(doc.brandName).trim();
  const tagline = String(doc.tagline || "").trim();
  const phone = String(doc.phone || "").trim();
  const email = String(doc.email || "").trim();
  const address = String(doc.address || "").trim();
  const website = safeHttpUrl(String(doc.website || "").trim());
  const logoUrl = safeHttpUrl(String(doc.logoUrl || "").trim()) || (String(doc.logoUrl || "").startsWith("/") ? String(doc.logoUrl) : "");
  const accent = HEX.test(String(doc.primaryColor || "")) ? String(doc.primaryColor) : "#2563eb";
  const onAccent = readableOn(accent);
  const wa = whatsappDigits(phone);
  const footerText = String(doc.footerText || "").trim();
  const showCredit = doc.showFooterCredit !== false;
  const mapUrl = address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}` : "";

  const buttonBase = "inline-flex min-h-11 items-center justify-center rounded-xl px-5 py-2.5 text-[15px] font-bold shadow-sm transition active:scale-[0.98]";

  return (
    <main className="min-h-screen bg-[#f6f7f9] text-[#111827]" lang="bn">
      <div className="h-2 w-full" style={{ backgroundColor: accent }} />
      <div className="mx-auto w-full max-w-2xl px-4 pb-16 pt-8 sm:px-6">
        <header className="rounded-3xl bg-white p-6 text-center shadow-sm ring-1 ring-black/5 sm:p-8">
          {logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logoUrl} alt="" className="mx-auto mb-4 h-24 w-24 rounded-2xl object-contain" referrerPolicy="no-referrer" />
          ) : (
            <div
              className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-2xl text-3xl font-extrabold"
              style={{ backgroundColor: accent, color: onAccent }}
              aria-hidden="true"
            >
              {Array.from(name)[0]?.toUpperCase()}
            </div>
          )}
          <h1 className="text-2xl font-extrabold leading-tight sm:text-3xl">{name}</h1>
          {tagline ? <p className="mt-1.5 text-[15px] text-[#4b5563]">{tagline}</p> : null}
          {shop.hours ? (
            <p className="mt-3 inline-block rounded-full bg-[#f3f4f6] px-3.5 py-1 text-[13px] font-semibold text-[#374151]">🕒 {shop.hours}</p>
          ) : null}

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            {wa ? (
              <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer" className={buttonBase} style={{ backgroundColor: "#16a34a", color: "#fff" }}>
                WhatsApp
              </a>
            ) : null}
            {phone ? (
              <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} className={buttonBase} style={{ backgroundColor: accent, color: onAccent }}>
                ফোন করুন
              </a>
            ) : null}
          </div>
        </header>

        {shop.about ? (
          <section className="mt-5 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-black/5">
            <h2 className="text-lg font-extrabold">আমাদের সম্পর্কে</h2>
            <p className="mt-2 whitespace-pre-line text-[15px] leading-7 text-[#374151]">{shop.about}</p>
          </section>
        ) : null}

        {shop.services.length > 0 ? (
          <section className="mt-5 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-black/5">
            <h2 className="text-lg font-extrabold">সার্ভিস ও দাম</h2>
            <ul className="mt-3 divide-y divide-[#eef0f3]">
              {shop.services.map((service, index) => (
                <li key={`${service.name}-${index}`} className="flex items-start justify-between gap-4 py-3">
                  <span className="min-w-0 text-[15px] font-semibold">{service.name}</span>
                  {service.price ? (
                    <span className="shrink-0 rounded-lg px-2.5 py-0.5 text-[14px] font-extrabold" style={{ backgroundColor: `${accent}1a`, color: accent }}>
                      {service.price}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {(address || email || website || phone) ? (
          <section className="mt-5 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-black/5">
            <h2 className="text-lg font-extrabold">যোগাযোগ</h2>
            <dl className="mt-3 space-y-3 text-[15px]">
              {phone ? (<div><dt className="text-[12.5px] font-semibold text-[#6b7280]">ফোন</dt><dd><a className="font-semibold underline-offset-2 hover:underline" href={`tel:${phone.replace(/[^\d+]/g, "")}`}>{phone}</a></dd></div>) : null}
              {email ? (<div><dt className="text-[12.5px] font-semibold text-[#6b7280]">ইমেইল</dt><dd><a className="font-semibold underline-offset-2 hover:underline" href={`mailto:${email}`}>{email}</a></dd></div>) : null}
              {address ? (<div><dt className="text-[12.5px] font-semibold text-[#6b7280]">ঠিকানা</dt><dd><a className="font-semibold underline-offset-2 hover:underline" href={mapUrl} target="_blank" rel="noopener noreferrer">{address}</a></dd></div>) : null}
              {website ? (<div><dt className="text-[12.5px] font-semibold text-[#6b7280]">ওয়েবসাইট</dt><dd><a className="break-all font-semibold underline-offset-2 hover:underline" href={website} target="_blank" rel="noopener noreferrer nofollow">{website.replace(/^https?:\/\//, "")}</a></dd></div>) : null}
            </dl>
          </section>
        ) : null}

        <footer className="mt-8 space-y-1 text-center text-[12.5px] text-[#6b7280]">
          {footerText ? <p>{footerText}</p> : null}
          {showCredit ? <p>Powered by Seba Lagbe</p> : null}
        </footer>
      </div>
    </main>
  );
}
