"use client";

import { useParams } from "next/navigation";
import { Crown, Loader2, Lock } from "lucide-react";
import PrintMediaEditor from "../../PrintMediaEditor";
import { PRINT_MEDIA_TEMPLATES } from "../../templateCatalog";
import { usePrintMediaAccess } from "../../usePrintMediaAccess";

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen flex items-center justify-center bg-[color:var(--t-card-3)] p-6">
      <div className="max-w-md rounded-2xl bg-white border border-[color:var(--t-line)] p-8 text-center shadow-sm">{children}</div>
    </main>
  );
}

export default function PrintMediaEditorPage() {
  const params = useParams();
  const access = usePrintMediaAccess();
  const rawId = params?.id;
  const templateId = Number(Array.isArray(rawId) ? rawId[0] : rawId);

  if (!Number.isInteger(templateId) || !PRINT_MEDIA_TEMPLATES.some((template) => template.id === templateId)) {
    return (
      <Shell>
        <h1 className="text-xl font-bold text-[color:var(--t-ink)]">Template not found</h1>
        <a href="/print-media" className="inline-flex mt-4 rounded-xl bg-[color:var(--t-accent)] px-4 py-2 text-white font-bold">Back to Print Media</a>
      </Shell>
    );
  }

  // The server tells us whether this template is Premium and whether this account's plan includes it.
  if (access.status === "loading") {
    return (
      <Shell>
        <Loader2 className="mx-auto animate-spin text-[color:var(--t-accent)]" size={28} />
        <p className="mt-3 text-sm font-semibold text-[color:var(--t-ink-3)]">টেমপ্লেট খোলা হচ্ছে…</p>
      </Shell>
    );
  }

  if (access.status === "error") {
    return (
      <Shell>
        <h1 className="text-lg font-bold text-[color:var(--t-ink)]">অ্যাক্সেস যাচাই করা যায়নি</h1>
        <p className="mt-2 text-sm text-[color:var(--t-ink-3)]">ইন্টারনেট বা লগইন যাচাই করে আবার চেষ্টা করুন।</p>
        <div className="mt-4 flex justify-center gap-2">
          <button type="button" onClick={access.retry} className="rounded-xl bg-[color:var(--t-accent)] px-4 py-2 text-white font-bold">আবার চেষ্টা করুন</button>
          <a href="/print-media" className="rounded-xl border border-[color:var(--t-line)] px-4 py-2 font-bold text-[color:var(--t-ink-2)]">ফিরে যান</a>
        </div>
      </Shell>
    );
  }

  if (access.isPremium(templateId) && !access.canUsePremium) {
    return (
      <Shell>
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#F5B93A] to-[#E8851A] text-[#3A2204]">
          <Lock size={26} />
        </span>
        <h1 className="mt-4 text-xl font-bold text-[color:var(--t-ink)]">এটি প্রিমিয়াম টেমপ্লেট</h1>
        <p className="mt-2 text-sm leading-6 text-[color:var(--t-ink-3)]">
          এই টেমপ্লেট খুলতে ও ডাউনলোড করতে "Print Media Premium" আছে এমন সাবস্ক্রিপশন প্ল্যান লাগবে।
        </p>
        <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <a href="/subscription" className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#E86618] px-5 py-2.5 font-extrabold text-white hover:bg-[#D9570C]">
            <Crown size={16} /> আনলক করুন
          </a>
          <a href="/print-media" className="inline-flex items-center justify-center rounded-xl border border-[color:var(--t-line)] px-5 py-2.5 font-bold text-[color:var(--t-ink-2)]">
            সব টেমপ্লেট দেখুন
          </a>
        </div>
      </Shell>
    );
  }

  return <PrintMediaEditor templateId={templateId} />;
}
